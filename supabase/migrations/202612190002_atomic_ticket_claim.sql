-- Atomic first-response ticket claim.
-- Call only from the trusted server after validating the caller's Supabase session.
-- EXECUTE is restricted to service_role; the function re-checks the target agent state.
create or replace function directchat.claim_ticket_with_first_response(
  p_ticket_id uuid,
  p_agent_id uuid,
  p_message text
) returns table(ticket_id uuid, conversation_id uuid, assignment_id uuid)
language plpgsql
security definer
set search_path = pg_catalog, directchat
as $$
declare
  v_ticket directchat.tickets%rowtype;
  v_assignment_id uuid;
  v_agent directchat.agents%rowtype;
begin
  if p_message is null or length(trim(p_message)) = 0 or length(p_message) > 20000 then
    raise exception 'A valid first response is required' using errcode = '22023';
  end if;

  select * into v_ticket
  from directchat.tickets
  where id = p_ticket_id
  for update;

  if not found or v_ticket.status not in ('pending','awaiting_assignment') then
    raise exception 'Ticket is no longer available' using errcode = 'P0002';
  end if;

  select * into v_agent
  from directchat.agents
  where user_id = p_agent_id
  for update;

  if not found or v_agent.status <> 'available' or not v_agent.accepts_tickets
     or v_agent.active_conversations >= v_agent.max_concurrent_conversations then
    raise exception 'Agent is not eligible to accept this ticket' using errcode = '42501';
  end if;

  update directchat.tickets
     set status = 'in_progress',
         assigned_agent_id = p_agent_id,
         accepted_at = now(),
         first_response_at = now()
   where id = p_ticket_id;

  insert into directchat.ticket_assignments(ticket_id,agent_id,assignment_type,accepted_at,first_response_at)
  values(p_ticket_id,p_agent_id,'automatic',now(),now())
  returning id into v_assignment_id;

  insert into directchat.messages(conversation_id,sender_id,sender_type,content,delivery_status)
  values(v_ticket.conversation_id,p_agent_id,'agent',trim(p_message),'persisted');

  update directchat.conversations
     set state = 'assigned_human',
         primary_agent_id = p_agent_id,
         last_message_at = now(),
         updated_at = now()
   where id = v_ticket.conversation_id;

  update directchat.agents
     set status = 'busy',
         active_conversations = active_conversations + 1
   where user_id = p_agent_id;

  insert into directchat.conversation_events(conversation_id,actor_id,event_type,payload)
  values(v_ticket.conversation_id,p_agent_id,'ticket_claimed',jsonb_build_object('ticket_id',p_ticket_id,'assignment_id',v_assignment_id));

  return query select p_ticket_id,v_ticket.conversation_id,v_assignment_id;
end;
$$;

revoke all on function directchat.claim_ticket_with_first_response(uuid,uuid,text) from public, anon, authenticated;
grant execute on function directchat.claim_ticket_with_first_response(uuid,uuid,text) to service_role;
