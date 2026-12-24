export type LeadStatus = 'new' | 'contacted' | 'quoted' | 'negotiation' | 'converted' | 'lost';
export type EnquiryLead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  port: string;
  vehicle: string;
  knownVehicle: string | null;
  message: string;
  lang: string;
  source: string;
  customerId?: string;
  customerUsername?: string;
  receivedAt: string;
  status: LeadStatus;
  statusUpdatedAt?: string;
};

const API = 'https://vercel.com/api/blob';
const PREFIX = 'admin/leads/';

function credentials() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error('Admin lead storage is not configured.');
  const storeId = token.split('_')[3];
  if (!storeId) throw new Error('Unable to resolve the connected Blob store.');
  return { token, storeId };
}

async function apiRequest(path: string, init: RequestInit = {}) {
  const { token, storeId } = credentials();
  const headers = new Headers(init.headers);
  headers.set('authorization', 'Bearer ' + token);
  headers.set('x-vercel-blob-store-id', storeId);
  headers.set('x-api-version', '13');
  headers.set('x-api-blob-request-id', storeId + ':' + Date.now() + ':' + crypto.randomUUID());
  headers.set('x-api-blob-request-attempt', '0');
  const response = await fetch(API + path, { ...init, headers, cache: 'no-store' });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error('Lead storage request failed (' + response.status + '): ' + detail.slice(0, 180));
  }
  return response;
}

function blobUrl(storeId: string, pathname: string) {
  const encoded = pathname.split('/').map(encodeURIComponent).join('/');
  return 'https://' + storeId + '.private.blob.vercel-storage.com/' + encoded;
}

async function readPath(pathname: string): Promise<EnquiryLead | null> {
  const { token, storeId } = credentials();
  const response = await fetch(blobUrl(storeId, pathname), {
    headers: { authorization: 'Bearer ' + token },
    cache: 'no-store'
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Could not read lead (' + response.status + ').');
  return await response.json() as EnquiryLead;
}

async function writePath(pathname: string, lead: EnquiryLead, overwrite: boolean) {
  await apiRequest('/?pathname=' + encodeURIComponent(pathname), {
    method: 'PUT',
    headers: {
      'x-vercel-blob-access': 'private',
      'x-content-type': 'application/json',
      'x-add-random-suffix': '0',
      'x-allow-overwrite': overwrite ? '1' : '0'
    },
    body: JSON.stringify(lead)
  });
}

export async function saveEnquiry(input: Omit<EnquiryLead, 'id' | 'status' | 'statusUpdatedAt'>, existingId?: string, statusOverride?: LeadStatus) {
  const id = existingId || crypto.randomUUID();
  const pathname = existingId ? PREFIX + 'portal-' + id + '.json' : PREFIX + Date.now() + '-' + id + '.json';
  const existing = existingId ? await readPath(pathname) : null;
  const lead: EnquiryLead = { ...input, id, status: statusOverride || existing?.status || 'new', statusUpdatedAt: statusOverride && existing?.status !== statusOverride ? new Date().toISOString() : existing?.statusUpdatedAt };
  await writePath(pathname, lead, !!existingId);
  return lead;
}

export async function readEnquiries(): Promise<(EnquiryLead & { pathname: string })[]> {
  let cursor: string | undefined;
  let hasMore = true;
  const paths: string[] = [];
  while (hasMore) {
    const params = new URLSearchParams({ prefix: PREFIX, limit: '1000' });
    if (cursor) params.set('cursor', cursor);
    const response = await apiRequest('/?' + params.toString(), { method: 'GET' });
    const page = await response.json() as { blobs?: { pathname: string }[]; cursor?: string; hasMore?: boolean };
    paths.push(...(page.blobs || []).map((blob) => blob.pathname));
    hasMore = !!page.hasMore;
    cursor = page.cursor;
  }
  const rows: (EnquiryLead & { pathname: string })[] = [];
  for (let i = 0; i < paths.length; i += 12) {
    const batch = await Promise.all(paths.slice(i, i + 12).map(async (pathname) => {
      const lead = await readPath(pathname);
      return lead ? { ...lead, pathname } : null;
    }));
    rows.push(...batch.filter((row): row is EnquiryLead & { pathname: string } => !!row));
  }
  return rows.sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
}

export async function updateEnquiryStatus(pathname: string, status: LeadStatus) {
  if (!/^admin\/leads\/(?:[0-9]+-|portal-)[a-f0-9-]+\.json$/i.test(pathname)) {
    throw new Error('Invalid lead reference.');
  }
  const lead = await readPath(pathname);
  if (!lead) throw new Error('Lead not found.');
  const updated: EnquiryLead = { ...lead, status, statusUpdatedAt: new Date().toISOString() };
  await writePath(pathname, updated, true);
  return updated;
}

export const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'quoted', 'negotiation', 'converted', 'lost'];


export type DirectChatMessage = { role: 'assistant' | 'user'; text: string; at: string };
export type DirectChatConversation = {
  id: string;
  startedAt: string;
  updatedAt: string;
  messages: DirectChatMessage[];
};
const CHAT_PREFIX = 'admin/directchat/';

export async function saveDirectChatTurn(id: string, userText: string, assistantText: string) {
  if (!/^[a-f0-9-]{20,40}$/i.test(id)) throw new Error('Invalid chat reference.');
  const pathname = CHAT_PREFIX + id + '.json';
  const existing = await readChatPath(pathname);
  const now = new Date().toISOString();
  const conversation: DirectChatConversation = existing || { id, startedAt: now, updatedAt: now, messages: [] };
  conversation.messages.push(
    { role: 'user', text: userText.slice(0, 1000), at: now },
    { role: 'assistant', text: assistantText.slice(0, 3000), at: now }
  );
  conversation.messages = conversation.messages.slice(-100);
  conversation.updatedAt = now;
  await writeChatPath(pathname, conversation, !!existing);
}

async function readChatPath(pathname: string): Promise<DirectChatConversation | null> {
  const { token, storeId } = credentials();
  const response = await fetch(blobUrl(storeId, pathname), { headers: { authorization: 'Bearer ' + token }, cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Could not read chat (' + response.status + ').');
  return await response.json() as DirectChatConversation;
}

async function writeChatPath(pathname: string, chat: DirectChatConversation, overwrite: boolean) {
  await apiRequest('/?pathname=' + encodeURIComponent(pathname), {
    method: 'PUT',
    headers: {
      'x-vercel-blob-access': 'private',
      'x-content-type': 'application/json',
      'x-add-random-suffix': '0',
      'x-allow-overwrite': overwrite ? '1' : '0'
    },
    body: JSON.stringify(chat)
  });
}

export async function readDirectChats(): Promise<DirectChatConversation[]> {
  let cursor: string | undefined;
  let hasMore = true;
  const paths: string[] = [];
  while (hasMore) {
    const params = new URLSearchParams({ prefix: CHAT_PREFIX, limit: '1000' });
    if (cursor) params.set('cursor', cursor);
    const response = await apiRequest('/?' + params.toString(), { method: 'GET' });
    const page = await response.json() as { blobs?: { pathname: string }[]; cursor?: string; hasMore?: boolean };
    paths.push(...(page.blobs || []).map((blob) => blob.pathname));
    hasMore = !!page.hasMore;
    cursor = page.cursor;
  }
  const rows: DirectChatConversation[] = [];
  for (let i = 0; i < paths.length; i += 12) {
    const batch = await Promise.all(paths.slice(i, i + 12).map(readChatPath));
    rows.push(...batch.filter((row): row is DirectChatConversation => !!row));
  }
  return rows.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
