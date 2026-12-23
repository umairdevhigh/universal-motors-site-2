'use client';

import { useMemo, useState } from 'react';
import type { EnquiryLead, LeadStatus, DirectChatConversation } from '@/lib/adminStore';

type Lead = EnquiryLead & { pathname: string };
type CountRow = { label?: string; value?: string; count: number };
type Listing = {
  stockId: string; title: string; brand: string; brandSlug: string; model: string; year: number;
  type: string; body: string; stockCountry: string; stockLabel: string; status: 'available' | 'reserved' | 'sold';
  condition: string; priceUsd: number | null; demo: boolean; path: string; stockOwner: 'uml' | 'dealers'; stockOwnerLabel: string;
};
type Inventory = {
  summary: { total: number; active: number; reserved: number; sold: number; demo: number; uml: number; dealers: number };
  stockOrigins: CountRow[];
  makes: { slug: string; name: string; count: number; models: { name: string; count: number }[] }[];
  filters: { name: string; values: CountRow[] }[];
  listings: Listing[];
};
type Props = { inventory: Inventory; initialLeads: Lead[]; storageError: boolean };
type Tab = 'overview' | 'leads' | 'chats' | 'listings' | 'makes' | 'filters';
const STATUS_OPTIONS: LeadStatus[] = ['new', 'contacted', 'quoted', 'negotiation', 'converted', 'lost'];
const statusLabel = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n);
const escapeCsv = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';

function Stat({ label, value, note, tone }: { label: string; value: number | string; note?: string; tone?: string }) {
  return <div className={'admx-stat ' + (tone || '')}><span>{label}</span><b>{typeof value === 'number' ? fmt(value) : value}</b>{note && <small>{note}</small>}</div>;
}
function BarRows({ rows, total }: { rows: CountRow[]; total: number }) {
  return <div className="admx-bars">{rows.slice(0, 10).map((row) => <div className="admx-bar-row" key={row.label || row.value}>
    <div><span>{row.label || row.value}</span><b>{fmt(row.count)}</b></div>
    <div className="admx-track"><i style={{ width: Math.max(2, (row.count / Math.max(1, total)) * 100) + '%' }} /></div>
  </div>)}</div>;
}

export default function AdminDashboard({ inventory, initialLeads, storageError }: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [chats, setChats] = useState<DirectChatConversation[]>([]);
  const [chatSearch, setChatSearch] = useState('');
  const [chatError, setChatError] = useState('');
  const [selectedChat, setSelectedChat] = useState('');
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatus, setLeadStatus] = useState('all');
  const [listingSearch, setListingSearch] = useState('');
  const [listingStatus, setListingStatus] = useState('all');
  const [listingOrigin, setListingOrigin] = useState('all');
  const [listingOwner, setListingOwner] = useState('all');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [leadError, setLeadError] = useState(storageError ? 'Could not connect to private lead storage. Check the Vercel Blob connection.' : '');

  const filteredLeads = useMemo(() => leads.filter((lead) => {
    const haystack = [lead.name, lead.email, lead.phone, lead.country, lead.port, lead.vehicle, lead.message, lead.source].join(' ').toLowerCase();
    return (leadStatus === 'all' || lead.status === leadStatus) && haystack.includes(leadSearch.toLowerCase());
  }), [leads, leadSearch, leadStatus]);

  const filteredListings = useMemo(() => inventory.listings.filter((item) => {
    const haystack = [item.stockId, item.title, item.brand, item.model, item.stockLabel, item.type, item.body].join(' ').toLowerCase();
    return (listingStatus === 'all' || item.status === listingStatus) &&
      (listingOrigin === 'all' || item.stockCountry === listingOrigin) &&
      (listingOwner === 'all' || item.stockOwner === listingOwner) &&
      haystack.includes(listingSearch.toLowerCase());
  }), [inventory.listings, listingSearch, listingStatus, listingOrigin]);

  async function refreshChats() {
    setBusy('chats'); setChatError('');
    try {
      const response = await fetch('/api/admin/directchats', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Could not load chatbot conversations.');
      setChats(data.conversations || []);
      setNotice('Chatbot conversations refreshed.');
    } catch (error) { setChatError(error instanceof Error ? error.message : 'Could not load chatbot conversations.'); }
    finally { setBusy(''); }
  }

  async function refreshLeads() {
    setBusy('refresh');
    setLeadError('');
    try {
      const response = await fetch('/api/admin/leads', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Could not load enquiries.');
      setLeads(data.leads);
      setNotice('Enquiries refreshed.');
    } catch (error) {
      setLeadError(error instanceof Error ? error.message : 'Could not load enquiries.');
    } finally { setBusy(''); }
  }

  async function changeLeadStatus(pathname: string, status: LeadStatus) {
    setBusy(pathname);
    setLeadError('');
    try {
      const response = await fetch('/api/admin/leads', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pathname, status })
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Could not update lead.');
      setLeads((current) => current.map((lead) => lead.pathname === pathname ? { ...lead, ...data.lead } : lead));
      setNotice('Lead status updated.');
    } catch (error) {
      setLeadError(error instanceof Error ? error.message : 'Could not update lead.');
    } finally { setBusy(''); }
  }

  function exportLeads() {
    const headers = ['Received', 'Name', 'Email', 'Phone', 'Destination country', 'Port', 'Vehicle stock ID', 'Message', 'Source', 'Status'];
    const rows = filteredLeads.map((l) => [l.receivedAt, l.name, l.email, l.phone, l.country, l.port, l.vehicle, l.message, l.source, l.status]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'universal-motors-leads.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' }, { id: 'leads', label: 'Enquiries' }, { id: 'chats', label: 'Direct Chat' },
    { id: 'listings', label: 'Listings' }, { id: 'makes', label: 'Makes & models' }, { id: 'filters', label: 'Filter counts' }
  ];

  return <main className="admx">
    <header className="admx-header">
      <div className="admx-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Universal Motors" />
        <div><span>OWNER CONSOLE</span><h1>Admin Dashboard</h1><p>Inventory intelligence and customer enquiries</p></div>
      </div>
      <div className="admx-actions">
        <a className="admx-btn admx-btn--light" href="/" target="_blank" rel="noreferrer">View website ↗</a>
        <a className="admx-btn admx-btn--light" href="/admin/seo/">SEO dashboard</a>
        <form method="post" action="/api/admin/logout"><button className="admx-btn admx-btn--dark" type="submit">Log out</button></form>
      </div>
    </header>

    <nav className="admx-tabs" aria-label="Admin sections">
      {tabs.map((item) => <button key={item.id} className={tab === item.id ? 'is-active' : ''} onClick={() => { setTab(item.id); setNotice(''); if (item.id === 'chats') refreshChats(); }}>{item.label}</button>)}
    </nav>

    {(notice || leadError || chatError) && <div className={'admx-notice ' + (leadError || chatError ? 'is-error' : '')}>
      <span>{leadError || chatError || notice}</span>{(leadError || chatError) && <button onClick={() => { setLeadError(''); setChatError(''); }}>Dismiss</button>}
    </div>}

    {tab === 'overview' && <>
      <section className="admx-section">
        <div className="admx-section-heading"><div><span className="admx-kicker">INVENTORY SNAPSHOT</span><h2>Listing performance at a glance</h2></div><span className="admx-updated">Based on the current published inventory snapshot</span></div>
        <div className="admx-stats">
          <Stat label="Total listings" value={inventory.summary.total} note="All vehicle records" />
          <Stat label="Active listings" value={inventory.summary.active} note="Available for enquiry" tone="is-green" />
          <Stat label="Reserved" value={inventory.summary.reserved} note="Currently on hold" tone="is-amber" />
          <Stat label="Sold" value={inventory.summary.sold} note="Marked as sold" tone="is-muted" />
          <Stat label="Universal Motors stock" value={inventory.summary.uml} note="Owned listings" tone="is-green" />
          <Stat label="Dealer stock" value={inventory.summary.dealers} note="Third-party dealer listings" />
          <Stat label="Demo records" value={inventory.summary.demo} note="Sample catalogue records" tone="is-amber" />
          <Stat label="Customer enquiries" value={leads.length} note="Persisted in private storage" />
        </div>
      </section>
      <section className="admx-grid-2">
        <div className="admx-panel"><div className="admx-panel-heading"><h3>Inventory by stock origin</h3><span>{inventory.stockOrigins.length} origins</span></div><BarRows rows={inventory.stockOrigins.map((x) => ({ ...x, label: x.label || x.value }))} total={inventory.summary.total} /></div>
        <div className="admx-panel"><div className="admx-panel-heading"><h3>Listing status</h3><span>Availability mix</span></div>
          <div className="admx-status-summary">
            <div><b>{fmt(inventory.summary.active)}</b><span>Active</span><i className="is-active" style={{ width: (inventory.summary.active / Math.max(1, inventory.summary.total) * 100) + '%' }} /></div>
            <div><b>{fmt(inventory.summary.reserved)}</b><span>Reserved</span><i className="is-reserved" style={{ width: (inventory.summary.reserved / Math.max(1, inventory.summary.total) * 100) + '%' }} /></div>
            <div><b>{fmt(inventory.summary.sold)}</b><span>Sold</span><i className="is-sold" style={{ width: (inventory.summary.sold / Math.max(1, inventory.summary.total) * 100) + '%' }} /></div>
          </div>
        </div>
      </section>
      <section className="admx-grid-2">
        <div className="admx-panel"><div className="admx-panel-heading"><h3>Top makes</h3><button onClick={() => setTab('makes')}>View all →</button></div><BarRows rows={inventory.makes.slice(0, 8).map((x) => ({ label: x.name, count: x.count }))} total={inventory.summary.total} /></div>
        <div className="admx-panel"><div className="admx-panel-heading"><h3>Latest enquiries</h3><button onClick={() => setTab('leads')}>Manage leads →</button></div>
          {leads.length ? <div className="admx-recent">{leads.slice(0, 5).map((lead) => <div key={lead.id}><span className="admx-avatar">{lead.name.trim().charAt(0).toUpperCase() || '?'}</span><div><b>{lead.name}</b><small>{lead.country} · {lead.vehicle || 'General enquiry'}</small></div><em className={'admx-pill status-' + lead.status}>{statusLabel(lead.status)}</em></div>)}</div> : <p className="admx-empty">No stored enquiries yet. New form submissions will appear here.</p>}
        </div>
      </section>
      <p className="admx-footnote">Inventory counts reflect the data currently bundled with the deployed site. Lead records are stored separately in a private Vercel Blob store.</p>
    </>}

    {tab === 'leads' && <section className="admx-section">
      <div className="admx-section-heading"><div><span className="admx-kicker">CUSTOMER RELATIONSHIPS</span><h2>Enquiry management</h2><p>Review each customer request and move it through your sales pipeline.</p></div>
        <div className="admx-toolbar"><button className="admx-btn admx-btn--light" onClick={refreshLeads} disabled={busy === 'refresh'}>{busy === 'refresh' ? 'Refreshing…' : '↻ Refresh'}</button><button className="admx-btn admx-btn--gold" onClick={exportLeads}>Export CSV ↓</button></div>
      </div>
      <div className="admx-lead-kpis"><span><b>{leads.length}</b> Total</span><span><b>{leads.filter((l) => l.status === 'new').length}</b> New</span><span><b>{leads.filter((l) => l.status === 'contacted').length}</b> Contacted</span><span><b>{leads.filter((l) => l.status === 'converted').length}</b> Converted</span></div>
      <div className="admx-filters"><input value={leadSearch} onChange={(e) => setLeadSearch(e.target.value)} placeholder="Search name, email, phone, stock ID…" /><select value={leadStatus} onChange={(e) => setLeadStatus(e.target.value)}><option value="all">All statuses</option>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select></div>
      {filteredLeads.length ? <div className="admx-table-wrap"><table className="admx-table"><thead><tr><th>Customer</th><th>Destination</th><th>Vehicle</th><th>Received</th><th>Lead status</th><th>Details</th></tr></thead><tbody>
        {filteredLeads.map((lead) => <tr key={lead.id}>
          <td><b>{lead.name}</b><small>{lead.email}</small><small>{lead.phone || 'No phone provided'}</small>{lead.customerUsername && <a className="admx-profile-link" href={'/user/' + encodeURIComponent(lead.customerUsername) + '/'}>Open customer profile ↗</a>}</td>
          <td>{lead.country}<small>{lead.port || 'Port not specified'}</small></td>
          <td><b>{lead.vehicle || 'General enquiry'}</b><small>{lead.lang ? lead.lang.toUpperCase() : 'EN'}</small></td>
          <td>{new Date(lead.receivedAt).toLocaleString()}</td>
          <td><select className={'admx-status-select status-' + lead.status} value={lead.status} disabled={busy === lead.pathname} onChange={(e) => changeLeadStatus(lead.pathname, e.target.value as LeadStatus)}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select></td>
          <td><details className="admx-detail"><summary>View</summary><div><b>Message</b><p>{lead.message || 'No message provided.'}</p><b>Source listing</b><p>{lead.customerUsername ? <a href={'/user/' + encodeURIComponent(lead.customerUsername) + '/'}>Customer profile: /user/{lead.customerUsername}/</a> : lead.source ? <a href={lead.source} target="_blank" rel="noreferrer">{lead.source}</a> : 'Not captured'}</p><small>Lead reference: {lead.id}</small></div></details></td>
        </tr>)}
      </tbody></table></div> : <div className="admx-empty admx-empty--large"><b>No enquiries match this view.</b><span>Try a different search or status filter. New enquiries will be saved automatically.</span></div>}
      <p className="admx-footnote">Changing a status saves it to private storage. Customer contact details are only returned to authenticated admin sessions.</p>
    </section>}


    {tab === 'chats' && <section className="admx-section">
      <div className="admx-section-heading"><div><span className="admx-kicker">CUSTOMER CONVERSATIONS</span><h2>Direct Chat conversations</h2><p>Messages sent through the website chatbot, saved in private storage.</p></div>
        <div className="admx-toolbar"><button className="admx-btn admx-btn--light" onClick={refreshChats} disabled={busy === 'chats'}>{busy === 'chats' ? 'Refreshing…' : '↻ Refresh'}</button></div>
      </div>
      <div className="admx-lead-kpis"><span><b>{chats.length}</b> Conversations</span><span><b>{chats.reduce((n, c) => n + c.messages.filter(m => m.role === 'user').length, 0)}</b> Customer messages</span></div>
      <div className="admx-filters"><input value={chatSearch} onChange={e => setChatSearch(e.target.value)} placeholder="Search conversation messages…" /></div>
      {chats.filter(c => c.messages.some(m => m.text.toLowerCase().includes(chatSearch.toLowerCase()))).length ? <div className="admx-chat-list">
        {chats.filter(c => c.messages.some(m => m.text.toLowerCase().includes(chatSearch.toLowerCase()))).map(c => <details className="admx-panel" key={c.id} open={selectedChat === c.id} onToggle={e => { if ((e.currentTarget as HTMLDetailsElement).open) setSelectedChat(c.id); }}>
          <summary className="admx-panel-heading"><h3>Conversation · {c.id.slice(0, 8)}</h3><span>{new Date(c.updatedAt).toLocaleString()} · {c.messages.filter(m => m.role === 'user').length} customer messages</span></summary>
          <div className="admx-chat-messages">{c.messages.map((m, i) => <div className={'admx-chat-message ' + m.role} key={i}><b>{m.role === 'user' ? 'Visitor' : 'Assistant'}</b><p>{m.text}</p><small>{new Date(m.at).toLocaleString()}</small></div>)}</div>
        </details>)}
      </div> : <div className="admx-empty admx-empty--large"><b>No chatbot conversations found.</b><span>New Direct Chat messages will appear here after visitors send a message. Earlier chats were only stored in each visitor’s browser and cannot be recovered.</span></div>}
      <p className="admx-footnote">Conversations are accessible only after Admin login. Visitor messages are stored privately in Vercel Blob.</p>
    </section>}

    {tab === 'listings' && <section className="admx-section">
      <div className="admx-section-heading"><div><span className="admx-kicker">VEHICLE CATALOGUE</span><h2>Listings</h2><p>{fmt(inventory.listings.length)} vehicle records in the current inventory snapshot.</p></div></div>
      <div className="admx-filters"><input value={listingSearch} onChange={(e) => setListingSearch(e.target.value)} placeholder="Search make, model, stock ID…" /><select value={listingStatus} onChange={(e) => setListingStatus(e.target.value)}><option value="all">All statuses</option><option value="available">Active</option><option value="reserved">Reserved</option><option value="sold">Sold</option></select><select value={listingOrigin} onChange={(e) => setListingOrigin(e.target.value)}><option value="all">All stock origins</option>{inventory.stockOrigins.map((x) => <option key={x.value || x.label} value={x.value || x.label}>{x.label || x.value}</option>)}</select><select value={listingOwner} onChange={(e) => setListingOwner(e.target.value)}><option value="all">All stock owners</option><option value="uml">Universal Motors</option><option value="dealers">Dealers</option></select></div>
      <div className="admx-table-wrap"><table className="admx-table"><thead><tr><th>Vehicle</th><th>Stock ID</th><th>Origin</th><th>Stock owner</th><th>Category</th><th>Condition</th><th>Price (USD)</th><th>Status</th></tr></thead><tbody>
        {filteredListings.slice(0, 250).map((item) => <tr key={item.stockId}><td><a className="admx-vehicle-link" href={item.path} target="_blank" rel="noreferrer">{item.title}</a><small>{item.brand} · {item.body}</small></td><td><code>{item.stockId}</code>{item.demo && <small className="admx-demo-tag">Demo record</small>}</td><td>{item.stockLabel}</td><td>{item.stockOwnerLabel}</td><td>{item.type}</td><td>{item.condition}</td><td>{item.priceUsd == null ? 'On request' : '$' + fmt(item.priceUsd)}</td><td><em className={'admx-pill status-' + (item.status === 'available' ? 'active' : item.status)}>{item.status === 'available' ? 'Active' : statusLabel(item.status)}</em></td></tr>)}
      </tbody></table></div>
      <p className="admx-footnote">Showing {fmt(Math.min(filteredListings.length, 250))} of {fmt(filteredListings.length)} matching records. The dashboard is read-only for inventory at this stage; stock status changes should continue to come from the inventory feed/admin source.</p>
    </section>}

    {tab === 'makes' && <section className="admx-section">
      <div className="admx-section-heading"><div><span className="admx-kicker">MAKE & MODEL TAXONOMY</span><h2>Makes and models</h2><p>Expand any make to see its model-level inventory counts.</p></div><Stat label="Distinct makes" value={inventory.makes.length} /></div>
      <div className="admx-make-grid">{inventory.makes.map((make) => <details className="admx-make" key={make.slug}><summary><span className="admx-make-mark">{make.name.slice(0, 1)}</span><span className="admx-make-name"><b>{make.name}</b><small>{make.models.length} models</small></span><strong>{fmt(make.count)}</strong></summary><div className="admx-model-list">{make.models.map((model) => <div key={model.name}><span>{model.name}</span><b>{fmt(model.count)}</b></div>)}</div></details>)}</div>
    </section>}

    {tab === 'filters' && <section className="admx-section">
      <div className="admx-section-heading"><div><span className="admx-kicker">FACET INVENTORY</span><h2>Filter option counts</h2><p>Number of listings matching each available filter value in the current stock snapshot.</p></div></div>
      <div className="admx-filter-grid">{inventory.filters.map((group) => <div className="admx-panel" key={group.name}><div className="admx-panel-heading"><h3>{group.name}</h3><span>{group.values.length} values</span></div>
        {group.values.length ? <div className="admx-filter-values">{group.values.map((row) => <div key={row.value}><span>{row.value}</span><b>{fmt(row.count)}</b></div>)}</div> : <p className="admx-empty">No values in current inventory.</p>}
      </div>)}</div>
    </section>}
  </main>;
}
