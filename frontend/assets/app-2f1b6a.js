import React from "https://esm.sh/react@18";
import { createRoot } from "https://esm.sh/react-dom@18/client";

function httpsThumb(thumbnail, variant='portrait_xlarge'){
  if(!thumbnail) return null;
  let path = (thumbnail.path||'').replace('http://','https://');
  const ext = thumbnail.extension||'jpg';
  if(path.includes('image_not_available')) return null;
  return `${path}/${variant}.${ext}`;
}
function itemTitle(resource, item){ return item?.name || item?.fullName || item?.title || `#${item?.id}` }
function itemSub(resource, item){
  if(resource==='characters') return `${(item?.comics?.available)||0} comics`;
  if(resource==='comics') return (item?.dates?.find(d=>d.type==='onsaleDate')?.date||'').slice(0,10);
  if(resource==='series') return `${item?.startYear||''}–${item?.endYear||''}`;
  if(resource==='creators') return item?.fullName||'';
  return '';
}
function marvelLink(item){ const u=(item?.urls?.find(x=>x.type==='detail'))||(item?.urls?.[0]); return u?u.url:'https://marvel.com' }
function itemKey(resource,item){ return `${resource}:${item.id}` }

const API={
  list: async (resource,{q='',limit=20,offset=0,orderBy='',comics,series,events,creators}={})=>{
    const p=new URLSearchParams({limit,offset});
    if(q) p.set('q',q);
    if(orderBy) p.set('orderBy',orderBy);
    if(comics) p.set('comics',String(comics));
    if(series) p.set('series',String(series));
    if(events) p.set('events',String(events));
    if(creators) p.set('creators',String(creators));
    const r=await fetch(`/api/${resource}?`+p.toString());
    if(!r.ok) throw new Error('Erro '+r.status);
    return r.json();
  },
  detail: async (resource,id)=>{ const r=await fetch(`/api/${resource}/${id}`); if(!r.ok) throw new Error('Erro '+r.status); return r.json(); },
  search: async (kind,q,limit=10)=>{ const p=new URLSearchParams({q,limit}); const r=await fetch(`/api/search/${kind}?`+p.toString()); if(!r.ok) throw new Error('Erro '+r.status); return r.json(); }
};

function useDebouncedCallback(fn, delay){
  const ref=React.useRef();
  React.useEffect(()=>()=>clearTimeout(ref.current),[]);
  return React.useCallback((...args)=>{ clearTimeout(ref.current); ref.current=setTimeout(()=>fn(...args),delay); },[fn,delay]);
}

function Sidebar({active,onNav,theme,toggleTheme}){
  const items=[['characters','Characters'],['comics','Comics'],['series','Series'],['creators','Creators'],['events','Events'],['favorites','★ Favorites']];
  return React.createElement('aside',{className:'sidebar'},
    React.createElement('div',{className:'row'},
      React.createElement('h1',null,'MarvelApp'),
      React.createElement('button',{className:'theme-toggle',title:theme==='dark'?'Tema claro':'Tema escuro',onClick:toggleTheme}, theme==='dark'?'☀️':'🌙')
    ),
    React.createElement('nav',null,
      items.map(([key,label])=>React.createElement('button',{key,className:active===key?'active':'',onClick:()=>onNav(key)},label))
    ),
    React.createElement('footer',null,React.createElement('small',null,'Data provided by Marvel. © 2014 Marvel'))
  );
}

function Toolbar({onSearch,onOrder}){
  const ref=React.useRef(null);
  const deb=useDebouncedCallback(()=>onSearch(ref.current.value.trim()),350);
  React.useEffect(()=>{ const el=ref.current; el.addEventListener('input',deb); return ()=>el.removeEventListener('input',deb); },[deb]);
  return React.createElement('header',{className:'toolbar'},
    React.createElement('input',{ref,type:'search',placeholder:'Buscar...'}),
    React.createElement('select',{onChange:e=>onOrder(e.target.value)},
      React.createElement('option',{value:''},'Ordenação'),
      React.createElement('option',{value:'name'},'Nome ↑'),
      React.createElement('option',{value:'-name'},'Nome ↓'),
      React.createElement('option',{value:'title'},'Título ↑'),
      React.createElement('option',{value:'-title'},'Título ↓')
    )
  );
}

function Combo({value,kind,onSelect,placeholder,display}){
  const [open,setOpen]=React.useState(false);
  const [items,setItems]=React.useState([]);
  const ref=React.useRef(null); const wrap=React.useRef(null);
  React.useEffect(()=>{ const out=e=>{ if(wrap.current && !wrap.current.contains(e.target)) setOpen(false); }; window.addEventListener('click',out); return ()=>window.removeEventListener('click',out); },[]);
  const deb=useDebouncedCallback(async()=>{ const q=ref.current.value; if(!q){ setItems([]); return;} const res=await API.search(kind,q,10); setItems(res?.data?.results||[]); },250);
  function select(it){ onSelect(it?{id:it.id,label:display(it)}:null); setOpen(false); if(ref.current) ref.current.value = it ? display(it) : '' }
  return React.createElement('div',{className:'combo',ref:wrap},
    React.createElement('input',{ref,type:'text',placeholder,defaultValue:value,onInput:deb,onFocus:()=>setOpen(true)}),
    open && items.length>0 && React.createElement('div',{className:'list',role:'listbox'},
      items.map(it=>React.createElement('div',{key:it.id,className:'item',role:'option',onClick:()=>select(it)},display(it)))
    )
  );
}

function FilterBar({state,setFilter}){
  return React.createElement('section',{className:'filters'},
    React.createElement(Combo,{value:state.filters.comicsLabel,kind:'comics',onSelect:v=>setFilter('comics',v),placeholder:'Filtrar por Comic (digite para buscar)',display:it=>it.title}),
    React.createElement(Combo,{value:state.filters.seriesLabel,kind:'series',onSelect:v=>setFilter('series',v),placeholder:'Filtrar por Series (digite para buscar)',display:it=>it.title}),
    React.createElement(Combo,{value:state.filters.eventsLabel,kind:'events',onSelect:v=>setFilter('events',v),placeholder:'Filtrar por Events (digite para buscar)',display:it=>it.title||it.name}),
    React.createElement(Combo,{value:state.filters.creatorsLabel,kind:'creators',onSelect:v=>setFilter('creators',v),placeholder:'Filtrar por Creators (digite para buscar)',display:it=>it.fullName||it.name}),
    state.filters.comics && React.createElement('span',{className:'chip'},'Comic: ',state.filters.comicsLabel,' ',React.createElement('button',{onClick:()=>setFilter('comics',null),'aria-label':'Limpar'},'✕')),
    state.filters.series && React.createElement('span',{className:'chip'},'Series: ',state.filters.seriesLabel,' ',React.createElement('button',{onClick:()=>setFilter('series',null),'aria-label':'Limpar'},'✕')),
    state.filters.events && React.createElement('span',{className:'chip'},'Events: ',state.filters.eventsLabel,' ',React.createElement('button',{onClick:()=>setFilter('events',null),'aria-label':'Limpar'},'✕')),
    state.filters.creators && React.createElement('span',{className:'chip'},'Creators: ',state.filters.creatorsLabel,' ',React.createElement('button',{onClick:()=>setFilter('creators',null),'aria-label':'Limpar'},'✕'))
  );
}

function Card({resource,item,favorites,toggleFav}){
  const title=itemTitle(resource,item); const sub=itemSub(resource,item);
  const img=httpsThumb(item.thumbnail)||'/assets/placeholder.svg'; const key=itemKey(resource,item);
  const fav=favorites.has(key)?'★':'☆'; const link=marvelLink(item);
  function open(){ const ev=new CustomEvent('open-item',{detail:{resource,id:item.id}}); window.dispatchEvent(ev) }
  return React.createElement('article',{className:'card','data-id':item.id},
    React.createElement('button',{className:'fav',title:'Favoritar',onClick:()=>toggleFav(key)},fav),
    React.createElement('img',{loading:'lazy',src:img,alt:title,onClick:open}),
    React.createElement('div',{className:'info'},
      React.createElement('div',{className:'title'},title),
      React.createElement('div',{className:'meta'},sub),
      React.createElement('a',{href:link,target:'_blank',rel:'noopener noreferrer',className:'meta'},'Ver no site da Marvel')
    )
  );
}

function Grid({resource,items,favorites,toggleFav}){
  return React.createElement('section',{className:'grid'}, items.map(it=>React.createElement(Card,{key:it.id,resource,item:it,favorites,toggleFav})));
}

function Modal(){
  const [open,setOpen]=React.useState(false); const [data,setData]=React.useState(null);
  React.useEffect(()=>{ const handler=async ev=>{ const {resource,id}=ev.detail; const res=await API.detail(resource,id); const it=(res?.data?.results||[])[0]; setData({resource,item:it}); setOpen(true) }; window.addEventListener('open-item',handler); return ()=>window.removeEventListener('open-item',handler); },[]);
  if(!open) return null; const it=data?.item; const title=itemTitle(data?.resource,it); const img=httpsThumb(it?.thumbnail,'landscape_incredible')||httpsThumb(it?.thumbnail)||'/assets/placeholder.svg'; const desc=it?.description||'Sem descrição disponível.'; const link=marvelLink(it);
  return React.createElement('div',{className:'modal-overlay',onClick:()=>setOpen(false)},
    React.createElement('div',{className:'modal',onClick:e=>e.stopPropagation()},
      React.createElement('button',{className:'close',onClick:()=>setOpen(false)},'Fechar'),
      React.createElement('header',{className:'modal-header'},
        React.createElement('img',{src:img,alt:title}),
        React.createElement('div',null,
          React.createElement('h2',null,title),
          React.createElement('p',{className:'desc'},desc),
          React.createElement('p',null, React.createElement('a',{href:link,target:'_blank',rel:'noopener'},'Abrir na Marvel'))
        )
      )
    )
  );
}

function App(){
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = localStorage.getItem('theme') || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', initialTheme);
  const [theme,setTheme]=React.useState(initialTheme);
  const [state,setState]=React.useState({ resource:'characters', q:'', orderBy:'', limit:20, offset:0, loading:false, done:false, items:[], filters:{ comics:null, comicsLabel:'', series:null, seriesLabel:'', events:null, eventsLabel:'', creators:null, creatorsLabel:'' }, favorites: new Set(JSON.parse(localStorage.getItem('favorites')||'[]')) });
  const sentinel=React.useRef(null);
  function saveFavs(setFav){ localStorage.setItem('favorites', JSON.stringify(Array.from(setFav))) }
  function resetAndLoad(ns){ setState(s=>({...s, ...ns, offset:0, done:false, items:[]})) }
  async function loadMore(){ setState(s=>({...s,loading:true})); try{ const data=await API.list(state.resource,{ q:state.q, limit:state.limit, offset:state.offset, orderBy:state.orderBy, comics:state.filters.comics||undefined, series:state.filters.series||undefined, events:state.filters.events||undefined, creators:state.filters.creators||undefined}); const results=data?.data?.results||[]; setState(s=>({...s, items:[...s.items, ...results], offset:s.offset+results.length, done: results.length < s.limit, loading:false })); } catch(e){ console.error(e); setState(s=>({...s,loading:false})) } }
  React.useEffect(()=>{ const el=sentinel.current; if(!el) return; const io=new IntersectionObserver((en)=>{ if(en[0].isIntersecting) loadMore() }); io.observe(el); return ()=>io.disconnect(); },[state.resource,state.q,state.orderBy,state.filters]);
  React.useEffect(()=>{ resetAndLoad({}); },[]);
  function onSearch(q){ resetAndLoad({ q }) }
  function onOrder(orderBy){ resetAndLoad({ orderBy }) }
  function onNav(target){ if(target==='favorites'){ const keys=Array.from(state.favorites).filter(k=>k.startsWith(state.resource+':')); const ids=new Set(keys.map(k=>Number(k.split(':')[1]))); const items=state.items.filter(i=>ids.has(i.id)); setState(s=>({...s,items,done:true})); } else { setState(s=>({...s,resource:target})); resetAndLoad({ resource:target, q:'', orderBy:'', filters:{ comics:null, comicsLabel:'', series:null, seriesLabel:'', events:null, eventsLabel:'', creators:null, creatorsLabel:'' } }); } }
  function toggleFav(key){ setState(s=>{ const set=new Set(s.favorites); set.has(key)?set.delete(key):set.add(key); saveFavs(set); return {...s, favorites:set} }) }
  function setFilter(kind,val){ if(!val){ resetAndLoad({ filters: { ...state.filters, [kind]:null, [`${kind}Label`]:'' } }); } else { resetAndLoad({ filters: { ...state.filters, [kind]:val.id, [`${kind}Label`]:val.label } }); } }
  function toggleTheme(){ const next=theme==='dark'?'light':'dark'; setTheme(next); document.documentElement.setAttribute('data-theme',next); localStorage.setItem('theme',next) }
  return React.createElement('div',{className:'app-grid'},
    React.createElement(Sidebar,{active:state.resource,onNav:onNav,theme,toggleTheme}),
    React.createElement('main',{className:'content'},
      React.createElement(Toolbar,{onSearch,onOrder}),
      React.createElement(FilterBar,{state,setFilter}),
      React.createElement(Grid,{resource:state.resource,items:state.items,favorites:state.favorites,toggleFav}),
      React.createElement('div',{ref:sentinel,className:'sentinel'})
    ),
    React.createElement(Modal,null)
  );
}

const root = createRoot(document.getElementById('root'));
root.render(React.createElement(App));
