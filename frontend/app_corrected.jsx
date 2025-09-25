const { useEffect, useMemo, useRef, useState } = React

function httpsThumb(thumbnail, variant='portrait_xlarge'){
  if(!thumbnail) return null
  let path = (thumbnail.path || '').replace('http://','https://')
  const ext = thumbnail.extension || 'jpg'
  if(path.includes('image_not_available')) return null
  return `${path}/${variant}.${ext}`
}
function itemTitle(resource, item){ return item?.name || item?.fullName || item?.title || `#${item?.id}` }
function itemSub(resource, item){
  if(resource === 'characters') return `${item?.comics?.available || 0} comics`
  if(resource === 'comics') return (item?.dates?.find(d => d.type === 'onsaleDate')?.date || '').slice(0,10)
  if(resource === 'series') return `${item?.startYear || ''}–${item?.endYear || ''}`
  if(resource === 'creators') return item?.fullName || ''
  return ''
}
function marvelLink(item){ const u = item?.urls?.find(x => x.type==='detail') || item?.urls?.[0]; return u ? u.url : 'https://marvel.com' }
function itemKey(resource, item){ return `${resource}:${item.id}` }

const API = {
  list: async (
    resource,
    { q = '', limit = 20, offset = 0, orderBy = '', comics, series, events, creators } = {}
  ) => {
    const params = new URLSearchParams({ limit, offset });
    if (q) params.set('q', q);
    if (orderBy) params.set('orderBy', orderBy);
    if (comics) params.set('comics', String(comics));
    if (series) params.set('series', String(series));
    if (events) params.set('events', String(events));
    if (creators) params.set('creators', String(creators));

    const res = await fetch(`/api/${resource}?` + params.toString());
    if (!res.ok) throw new Error('Erro ' + res.status);
    return res.json();
  },

  detail: async (resource, id) => {
    const r = await fetch(`/api/${resource}/${id}`);
    if (!r.ok) throw new Error('Erro ' + r.status);
    return r.json();
  },

  search: async (kind, q, limit = 10) => {
    const p = new URLSearchParams({ q, limit });
    const r = await fetch(`/api/search/${kind}?` + p.toString());
    if (!r.ok) throw new Error('Erro ' + r.status);
    return r.json();
  }
};


function Sidebar({ active, onNav, theme, toggleTheme }){
  const items = [
    { key:'characters', label:'Characters' },
    { key:'comics', label:'Comics' },
    { key:'series', label:'Series' },
    { key:'creators', label:'Creators' },
    { key:'events', label:'Events' },
    { key:'favorites', label:'★ Favorites' },
  ]
  const icon = theme==='dark' ? '☀️' : '🌙'
  const tip  = theme==='dark' ? 'Tema claro' : 'Tema escuro'
  return (
    <aside className="sidebar">
      <div className="row">
        <h1>MarvelApp</h1>
        <button className="theme-toggle" title={tip} aria-label={tip} onClick={toggleTheme}>{icon}</button>
      </div>
      <nav>
        {items.map(it => (
          <button key={it.key} className={active===it.key?'active':''} onClick={()=>onNav(it.key)}>{it.label}</button>
        ))}
      </nav>
      <footer><small>Data provided by Marvel. © 2014 Marvel</small></footer>
    </aside>
  )
}

function Toolbar({ onSearch, onOrder }){
  const ref = useRef(null)
  useEffect(()=>{
    let t; const el = ref.current
    const handler = ()=>{ clearTimeout(t); t=setTimeout(()=>onSearch(el.value.trim()),350) }
    el.addEventListener('input', handler)
    return ()=>{ el.removeEventListener('input', handler); clearTimeout(t) }
  },[])
  return (
    <header className="toolbar">
      <input ref={ref} type="search" placeholder="Buscar..." />
      <select onChange={e=>onOrder(e.target.value)}>
        <option value="">Ordenação</option>
        <option value="name">Nome ↑</option>
        <option value="-name">Nome ↓</option>
        <option value="title">Título ↑</option>
        <option value="-title">Título ↓</option>
      </select>
    </header>
  )
}

function Combo({ value, searchKind, onSelect, placeholder, display }){
  const [open,setOpen] = useState(false)
  const [items,setItems] = useState([])
  const ref = useRef(null)
  const wrap = useRef(null)
  useEffect(()=>{ const out = e=>{ if(wrap.current && !wrap.current.contains(e.target)) setOpen(false) }; window.addEventListener('click', out); return ()=>window.removeEventListener('click', out) },[])
  let timer
  async function onInput(){
    clearTimeout(timer); const q = ref.current.value
    timer = setTimeout(async()=>{ if(!q){ setItems([]); return } const res = await API.search(searchKind, q, 10); setItems(res?.data?.results||[]) },250)
  }
  function select(it){ onSelect(it ? { id:it.id, label: display(it) } : null); setOpen(false); if(ref.current) ref.current.value = it ? display(it) : '' }
  return (
    <div className="combo" ref={wrap}>
      <input ref={ref} type="text" placeholder={placeholder} defaultValue={value} onInput={onInput} onFocus={()=>setOpen(true)} />
      {open && items.length>0 && (
        <div className="list" role="listbox">
          {items.map(it => <div key={it.id} className="item" role="option" onClick={()=>select(it)}>{display(it)}</div>)}
        </div>
      )}
    </div>
  )
}

function FilterBar({ state, setFilter }){
  return (
    <section className="filters">
      <Combo value={state.filters.comicsLabel}   searchKind="comics"   onSelect={v=>setFilter('comics', v)}   placeholder="Filtrar por Comic (digite para buscar)"   display={it=>it.title} />
      <Combo value={state.filters.seriesLabel}   searchKind="series"   onSelect={v=>setFilter('series', v)}   placeholder="Filtrar por Series (digite para buscar)"  display={it=>it.title} />
      <Combo value={state.filters.eventsLabel}   searchKind="events"   onSelect={v=>setFilter('events', v)}   placeholder="Filtrar por Events (digite para buscar)"  display={it=>it.title || it.name} />
      <Combo value={state.filters.creatorsLabel} searchKind="creators" onSelect={v=>setFilter('creators', v)} placeholder="Filtrar por Creators (digite para buscar)" display={it=>it.fullName || it.name} />

      {state.filters.comics && (
        <span className="chip">Comic: {state.filters.comicsLabel} <button onClick={()=>setFilter('comics', null)} aria-label="Limpar">✕</button></span>
      )}
      {state.filters.series && (
        <span className="chip">Series: {state.filters.seriesLabel} <button onClick={()=>setFilter('series', null)} aria-label="Limpar">✕</button></span>
      )}
      {state.filters.events && (
        <span className="chip">Events: {state.filters.eventsLabel} <button onClick={()=>setFilter('events', null)} aria-label="Limpar">✕</button></span>
      )}
      {state.filters.creators && (
        <span className="chip">Creators: {state.filters.creatorsLabel} <button onClick={()=>setFilter('creators', null)} aria-label="Limpar">✕</button></span>
      )}
    </section>
  )
}

function Card({ resource, item, favorites, toggleFav }){
  const title = itemTitle(resource, item)
  const sub   = itemSub(resource, item)
  const img   = httpsThumb(item.thumbnail) || '/placeholder.svg'
  const key   = itemKey(resource, item)
  const fav   = favorites.has(key) ? '★' : '☆'
  const link  = marvelLink(item)
  const open  = ()=>{ const ev = new CustomEvent('open-item', { detail:{ resource, id:item.id }}); window.dispatchEvent(ev) }
  return (
    <article className="card" data-id={item.id}>
      <button className="fav" title="Favoritar" onClick={()=>toggleFav(key)}>{fav}</button>
      <img loading="lazy" src={img} alt={title} onClick={open} />
      <div className="info">
        <div className="title">{title}</div>
        <div className="meta">{sub}</div>
        <a href={link} target="_blank" rel="noopener noreferrer" className="meta">Ver no site da Marvel</a>
      </div>
    </article>
  )
}

function Grid({ resource, items, favorites, toggleFav }){
  return (<section className="grid">{items.map(it => <Card key={it.id} resource={resource} item={it} favorites={favorites} toggleFav={toggleFav} />)}</section>)
}

function Modal(){
  const [open,setOpen] = useState(false)
  const [data,setData] = useState(null)
  useEffect(()=>{
    const handler = async ev => { const {resource,id} = ev.detail; const res = await API.detail(resource, id); const it = (res?.data?.results||[])[0]; setData({resource,item:it}); setOpen(true) }
    window.addEventListener('open-item', handler)
    return ()=>window.removeEventListener('open-item', handler)
  },[])
  if(!open) return null
  const it = data?.item
  const title = itemTitle(data?.resource, it)
  const img   = httpsThumb(it?.thumbnail, 'landscape_incredible') || httpsThumb(it?.thumbnail) || '/placeholder.svg'
  const desc  = it?.description || 'Sem descrição disponível.'
  const link  = marvelLink(it)
  return (
    <div className="modal-overlay" onClick={()=>setOpen(false)}>
      <div className="modal" onClick={e=>e.stopPropagation()}>
        <button className="close" onClick={()=>setOpen(false)}>Fechar</button>
        <header className="modal-header">
          <img src={img} alt={title} />
          <div>
            <h2>{title}</h2>
            <p className="desc">{desc}</p>
            <p><a href={link} target="_blank" rel="noopener">Abrir na Marvel</a></p>
          </div>
        </header>
      </div>
    </div>
  )
}

function App(){
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  const initialTheme = localStorage.getItem('theme') || (prefersDark ? 'dark' : 'light')
  document.documentElement.setAttribute('data-theme', initialTheme)

  const [theme,setTheme] = useState(initialTheme)
  const [state,setState] = useState({
    resource:'characters', q:'', orderBy:'', limit:20, offset:0, loading:false, done:false, items:[],
    filters:{ comics:null, comicsLabel:'', series:null, seriesLabel:'', events:null, eventsLabel:'', creators:null, creatorsLabel:'' },
    favorites: new Set(JSON.parse(localStorage.getItem('favorites') || '[]'))
  })
  const sentinel = useRef(null)

  function saveFavs(setFav){ localStorage.setItem('favorites', JSON.stringify(Array.from(setFav))) }
  function resetAndLoad(ns){ setState(s=>({...s, ...ns, offset:0, done:false, items:[]})) }

  async function loadMore(){
    setState(s=>({...s, loading:true}))
    try {
      const data = await API.list(state.resource, { q:state.q, limit:state.limit, offset:state.offset, orderBy:state.orderBy,
        comics: state.filters.comics||undefined,
        series: state.filters.series||undefined,
        events: state.filters.events||undefined,
        creators: state.filters.creators||undefined,
      })
      const results = data?.data?.results || []
      setState(s=>({ ...s, items:[...s.items, ...results], offset:s.offset + results.length, done: results.length < s.limit, loading:false }))
    } catch(e){ console.error(e); setState(s=>({...s, loading:false})) }
  }

  useEffect(()=>{ const el=sentinel.current; if(!el) return; const io=new IntersectionObserver((en)=>{ if(en[0].isIntersecting) loadMore() }); io.observe(el); return ()=>io.disconnect() }, [state.resource, state.q, state.orderBy, state.filters])
  useEffect(()=>{ resetAndLoad({}) },[])

  function onSearch(q){ resetAndLoad({ q }) }
  function onOrder(orderBy){ resetAndLoad({ orderBy }) }
  function onNav(target){
    if(target==='favorites'){
      const keys = Array.from(state.favorites).filter(k=>k.startsWith(state.resource+':'))
      const ids = new Set(keys.map(k=>Number(k.split(':')[1])))
      const items = state.items.filter(i=>ids.has(i.id))
      setState(s=>({...s, items, done:true}))
    } else {
      setState(s=>({...s, resource:target}))
      resetAndLoad({ resource:target, q:'', orderBy:'', filters:{ comics:null, comicsLabel:'', series:null, seriesLabel:'', events:null, eventsLabel:'', creators:null, creatorsLabel:'' } })
    }
  }
  function toggleFav(key){ setState(s=>{ const set=new Set(s.favorites); set.has(key)?set.delete(key):set.add(key); saveFavs(set); return {...s, favorites:set} }) }

  function setFilter(kind, value){
    if(!value){
      resetAndLoad({ filters: { ...state.filters, [kind]:null, [`${kind}Label`] : '' } })
    } else {
      resetAndLoad({ filters: { ...state.filters, [kind]:value.id, [`${kind}Label`]: value.label } })
    }
  }

  function toggleTheme(){ const next = theme==='dark'?'light':'dark'; setTheme(next); document.documentElement.setAttribute('data-theme', next); localStorage.setItem('theme', next) }

  return (
    <div className="app-grid">
      <Sidebar active={state.resource} onNav={onNav} theme={theme} toggleTheme={toggleTheme} />
      <main className="content">
        <Toolbar onSearch={onSearch} onOrder={onOrder} />
        <FilterBar state={state} setFilter={setFilter} />
        <Grid resource={state.resource} items={state.items} favorites={state.favorites} toggleFav={toggleFav} />
        <div ref={sentinel} className="sentinel" />
      </main>
      <Modal />
    </div>
  )
}

const root = ReactDOM.createRoot(document.getElementById('root'))
root.render(<App />)
