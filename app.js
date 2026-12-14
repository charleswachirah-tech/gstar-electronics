const DB='gstar-electronics-v1',STORE='records';
let db,records=[],supa=null,cloudUser=null,syncTimer=null,syncing=false,syncQueued=false;
const seed=[
['Fast Charger',150],['Type-C Cable',100],['Normal USB Cable',70],['LED Bulb 5W',50],['LED Bulb 7W',60],['LED Bulb 9W',70],
['Rechargeable Bulb 20W',250],['Rechargeable Bulb 30W',300],['Rechargeable Bulb 40W',350],['Rechargeable Bulb 50W',400],
['Rotating Colour Bulb 5W',170],['Bluetooth Speaker - Hepu',1000],['Bluetooth Speaker - Hepu Medium',600],['Bluetooth Speaker - Deep Base',450],['Mini Speaker',250],
['Earpods Pro3',200],['Earpods Pro4',250],['Earpods E6s',280],['Neck/Bluetooth Headset G32',190],['2-in-1 Cable',200],
['Extension Socket - Black',100],['Extension Socket - Powerstar',160],['Extension Socket - Bab Astra',230],['Extension Socket - Caston',220],['Extension Socket - Marken',400],['Extension Socket - Higtop',200],
['Padlock - Ralison 50mm',210],['Padlock - Stellar 50mm',260],['Padlock - YK 50mm',150],['Padlock - Mindy 50mm',500],['Padlock - Mindy 40mm',420],
['TV Mount - Large',350],['TV Mount - Small',150],['TV/Fridge Surge Guard',350],['Heater - Large',160],['Heater - Medium',130],['Heater - Small',100],
['Double Pole Breaker',230],['Single Pole Breaker',110],['Single Socket',80],['Double Socket',160],['Crimping Tool',750]
];
const money=n=>'KSh '+Number(n||0).toLocaleString('en-KE',{maximumFractionDigits:2});
const today=()=>new Date().toISOString().slice(0,10);
const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();

function scheduleCloudSync(){
 clearTimeout(syncTimer);
 syncTimer=setTimeout(()=>{
  if(!navigator.onLine||!supa||!cloudUser)return;
  if(syncing){syncQueued=true;}else{syncNow();}
 },1000);
}

function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>{db=r.result;resolve()};r.onerror=()=>reject(r.error)})}
function put(r){return new Promise((res,rej)=>{const t=db.transaction(STORE,'readwrite');t.objectStore(STORE).put(r);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
function all(){return new Promise((res,rej)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}

async function del(id){
 const rows=await all(),old=rows.find(x=>x.id===id);
 if(!old)return;
 await put({...old,type:'__deleted',data:{},updated_at:new Date().toISOString(),dirty:true});
 await refresh();
 scheduleCloudSync();
}

async function save(type,data,id){
 const r={id:id||uid(),type,data,updated_at:new Date().toISOString(),dirty:true};
 await put(r);
 await refresh();
 scheduleCloudSync();
 return r;
}

const get=type=>records.filter(x=>x.type===type).map(x=>({...x.data,_id:x.id}));
const byId=id=>records.find(x=>x.id===id);

async function refresh(){records=await all();renderAll()}

function go(p){
 document.querySelectorAll('.page').forEach(x=>x.classList.add('hidden'));
 document.getElementById(p).classList.remove('hidden');
 document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.page===p));
 if(p==='stock')renderStock();
 if(p==='sales')renderSales();
 if(p==='expenses')renderExpenses();
 if(p==='reports')renderReports();
}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>go(b.dataset.page));

function renderAll(){
 renderHome();renderStock();renderSales();renderExpenses();renderReports();
 document.getElementById('todayLabel').textContent=new Date().toLocaleDateString();
}

function renderHome(){
 let s=get('sale'),t=s.filter(x=>x.date===today());
 document.getElementById('todaySales').textContent=money(t.reduce((a,x)=>a+x.total,0));
 document.getElementById('todayProfit').textContent=money(t.reduce((a,x)=>a+x.profit,0));
 let p=get('product');
 document.getElementById('stockCount').textContent=p.length;
 document.getElementById('lowCount').textContent=p.filter(x=>x.qty<=x.low).length;
 let recent=records.filter(r=>r.type!=='__deleted').sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).slice(0,5);
 document.getElementById('recent').innerHTML=recent.length?recent.map(r=>`<div class="item row"><span>${esc(r.data.name||r.type)}<small class="muted"> · ${r.type}</small></span><b>${money(r.data.total||r.data.amount||0)}</b></div>`).join(''):'<div class="empty">No activity yet. Add stock or record your first sale.</div>';
}

function renderStock(){
 let q=(document.getElementById('stockSearch')?.value||'').toLowerCase();
 let p=get('product').filter(x=>x.name.toLowerCase().includes(q));
 document.getElementById('stockList').innerHTML=p.length?p.sort((a,b)=>a.name.localeCompare(b.name)).map(x=>`<div class="item"><div class="row"><b>${esc(x.name)}</b><span class="pill">${x.qty} in stock</span></div><div class="row muted"><span>Buy: ${x.buy?money(x.buy):'Not set'} · Sell: ${x.sell?money(x.sell):'Not set'}</span><span>Low at ${x.low}</span></div><div class="actions"><button class="btn light small" onclick="editProduct('${x._id}')">Edit</button><button class="btn small" onclick="stockInFor('${x._id}')">Stock in</button><button class="btn light small" onclick="deleteProduct('${x._id}')">Delete</button></div></div>`).join(''):'<div class="empty">No matching products.</div>';
}

function renderSales(){
 let allSales=records.filter(r=>r.type==='sale'),product=document.getElementById('salesProduct');
 let keep=product?.value||'all',names=[...new Set(allSales.map(r=>r.data.productName).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 if(product){product.innerHTML='<option value="all">All products</option>'+names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');product.value=names.includes(keep)?keep:'all'}
 let from=document.getElementById('salesFrom')?.value||'',to=document.getElementById('salesTo')?.value||'',chosen=product?.value||'all',sort=document.getElementById('salesSort')?.value||'date-desc';
 let s=allSales.filter(r=>(!from||r.data.date>=from)&&(!to||r.data.date<=to)&&(chosen==='all'||r.data.productName===chosen));
 const date=r=>r.data.date||r.data.created||'';
 s.sort((a,b)=>sort==='date-asc'?date(a).localeCompare(date(b)):sort==='amount-desc'?Number(b.data.total)-Number(a.data.total):sort==='amount-asc'?Number(a.data.total)-Number(b.data.total):sort==='product-asc'?(a.data.productName||'').localeCompare(b.data.productName||''):sort==='quantity-desc'?Number(b.data.qty)-Number(a.data.qty):date(b).localeCompare(date(a)));
 let total=s.reduce((a,r)=>a+Number(r.data.total||0),0),profit=s.reduce((a,r)=>a+Number(r.data.profit||0),0),units=s.reduce((a,r)=>a+Number(r.data.qty||0),0);
 document.getElementById('salesFilteredTotal').textContent=money(total);
 document.getElementById('salesFilteredProfit').textContent=money(profit);
 document.getElementById('salesFilteredCount').textContent=s.length+' transactions';
 document.getElementById('salesFilteredUnits').textContent=units+' units sold';
 document.getElementById('salesResultLabel').textContent=s.length+' matching records';
 document.getElementById('salesList').innerHTML=s.length?s.map(r=>{let x=r.data;return `<div class="item"><div class="row"><b>${esc(x.productName)} × ${x.qty}</b><b>${money(x.total)}</b></div><div class="muted">${x.date} · ${esc(x.payment)} · Unit price ${money(x.price)} · Profit ${money(x.profit)}</div><div class="actions"><button class="btn light small" onclick="editSale('${r.id}')">Edit sale</button><button class="btn red small" onclick="deleteSale('${r.id}')">Delete</button></div></div>`}).join(''):'<div class="empty">No sales match these filters.</div>';
}

function resetSalesFilters(){
 ['salesFrom','salesTo'].forEach(id=>document.getElementById(id).value='');
 document.getElementById('salesProduct').value='all';
 document.getElementById('salesSort').value='date-desc';
 renderSales();
}

async function editSale(id){
 let saleRec=byId(id);
 if(!saleRec||saleRec.type!=='sale')return;
 let old=saleRec.data,products=get('product');
 let oldProduct=products.find(p=>p._id===old.productId)||products.find(p=>p.name===old.productName);
 show('Edit sale',`<form id="editSaleForm"><label>Product</label><select name="pid" required>${products.map(p=>`<option value="${p._id}" ${(p._id===(old.productId||oldProduct?._id))?'selected':''}>${esc(p.name)} — ${p.qty} in stock</option>`).join('')}</select><div class="formgrid"><div><label>Quantity sold</label><input name="qty" type="number" min="1" value="${old.qty}" required></div><div><label>Selling price each (KSh)</label><input name="price" type="number" min="0" step=".01" value="${old.price}" required></div></div><label>Payment method</label><select name="payment">${['Cash','M-Pesa','Bank','Credit'].map(v=>`<option ${v===old.payment?'selected':''}>${v}</option>`).join('')}</select><label>Date</label><input name="date" type="date" value="${old.date}" required><button class="btn yellow">Save changes</button></form>`);
 document.getElementById('editSaleForm').onsubmit=async e=>{
  e.preventDefault();
  let f=new FormData(e.target),target=byId(f.get('pid')),qty=Number(f.get('qty')),price=Number(f.get('price'));
  if(!target)return;
  let original=oldProduct?byId(oldProduct._id):null;
  if(!original){alert('The original product is no longer in inventory. Please restore it before editing this sale.');return}
  let available=target.data.qty+(target.id===original.id?Number(old.qty):0);
  if(qty>available){alert('Not enough stock. Available: '+available);return}
  let updatedOld={...original.data,qty:original.data.qty+Number(old.qty)};
  if(target.id===original.id){updatedOld={...updatedOld,qty:updatedOld.qty-qty}}
  else{
   let updatedTarget={...target.data,qty:target.data.qty-qty};
   await put({...target,data:updatedTarget,updated_at:new Date().toISOString(),dirty:true});
  }
  await put({...original,data:updatedOld,updated_at:new Date().toISOString(),dirty:true});
  let cost=Number(target.data.buy)||0,total=qty*price,profit=total-qty*cost;
  await put({...saleRec,data:{...old,productId:target.id,productName:target.data.name,qty,price,cost,total,profit,payment:f.get('payment'),date:f.get('date')},updated_at:new Date().toISOString(),dirty:true});
  document.getElementById('dlg').close();
  await refresh();
  scheduleCloudSync();
 };
}

async function deleteSale(id){
 let r=byId(id);
 if(!r||r.type!=='sale')return;
 if(!confirm('Delete this sale? Its quantity will be returned to stock.'))return;
 let x=r.data,p=get('product').find(p=>p._id===x.productId)||get('product').find(p=>p.name===x.productName);
 if(p){
  let pr=byId(p._id);
  await put({...pr,data:{...pr.data,qty:pr.data.qty+Number(x.qty)},updated_at:new Date().toISOString(),dirty:true});
 }
 await del(id);
}

function renderExpenses(){
 let e=get('expense').sort((a,b)=>(b.date||'').localeCompare(a.date));
 document.getElementById('expenseList').innerHTML=e.length?e.map(x=>`<div class="item"><div class="row"><div><b>${esc(x.name)}</b><div class="muted">${x.date} · ${esc(x.note||'')}</div></div><b>${money(x.amount)}</b></div><div class="actions"><button class="btn light small" onclick="editExpense('${x._id}')">Edit</button></div></div>`).join(''):'<div class="empty">No expenses recorded.</div>';
}

function reportDateBounds(){
 let mode=document.getElementById('reportRange')?.value||'all',now=new Date(),from='',to=today();
 if(mode==='today')from=to;
 else if(mode==='yesterday'){let d=new Date(now);d.setDate(d.getDate()-1);from=to=d.toISOString().slice(0,10)}
 else if(mode==='7'||mode==='30'){let d=new Date(now);d.setDate(d.getDate()-(Number(mode)-1));from=d.toISOString().slice(0,10)}
 else if(mode==='month')from=new Date(now.getFullYear(),now.getMonth(),1).toISOString().slice(0,10);
 else if(mode==='custom'){from=document.getElementById('reportFrom')?.value||'';to=document.getElementById('reportTo')?.value||''}
 return {from,to,mode};
}

function toggleCustomReportDates(){document.getElementById('customReportDates')?.classList.toggle('hidden',document.getElementById('reportRange').value!=='custom')}

function resetReportFilters(){
 document.getElementById('reportRange').value='all';
 document.getElementById('reportProduct').value='all';
 document.getElementById('reportPayment').value='all';
 document.getElementById('reportFrom').value='';
 document.getElementById('reportTo').value='';
 toggleCustomReportDates();renderReports();
}

function renderReports(){
 let allSales=get('sale'),allExpenses=get('expense'),productSelect=document.getElementById('reportProduct'),chosen=productSelect?.value||'all',names=[...new Set(allSales.map(x=>x.productName).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 if(productSelect){let keep=chosen;productSelect.innerHTML='<option value="all">All products</option>'+names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');productSelect.value=names.includes(keep)?keep:'all';chosen=productSelect.value}
 let bounds=reportDateBounds(),payment=document.getElementById('reportPayment')?.value||'all',inRange=d=>(!bounds.from||d>=bounds.from)&&(!bounds.to||d<=bounds.to);
 let s=allSales.filter(x=>inRange(x.date)&&(chosen==='all'||x.productName===chosen)&&(payment==='all'||x.payment===payment)),e=allExpenses.filter(x=>inRange(x.date));
 let sales=s.reduce((a,x)=>a+Number(x.total||0),0),profit=s.reduce((a,x)=>a+Number(x.profit||0),0),exp=e.reduce((a,x)=>a+Number(x.amount||0),0),units=s.reduce((a,x)=>a+Number(x.qty||0),0),net=profit-exp;
 [['allSales',sales],['allProfit',profit],['allExpenses',exp],['netProfit',net],['profitReserve',profit*0.10],['barProfitLabel',profit],['barExpenseLabel',exp]].forEach(([id,n])=>document.getElementById(id).textContent=money(n));
 document.getElementById('saleCount').textContent=s.length+' transaction'+(s.length===1?'':'s');
 document.getElementById('expenseCount').textContent=e.length+' entr'+(e.length===1?'y':'ies');
 document.getElementById('unitsSold').textContent=units.toLocaleString('en-KE');
 document.getElementById('profitMargin').textContent=(sales?((profit/sales)*100).toFixed(1):'0.0')+'% of sales';
 let scale=Math.max(sales,profit,exp,1);
 document.getElementById('barProfit').style.width=Math.min(100,profit/scale*100)+'%';
 document.getElementById('barExpense').style.width=Math.min(100,exp/scale*100)+'%';
 document.getElementById('reportNote').textContent='Showing '+(bounds.from?(bounds.from+(bounds.to&&bounds.to!==bounds.from?' to '+bounds.to:'')):'all dates')+' · '+s.length+' sales · '+e.length+' expenses'+(chosen!=='all'?' · '+chosen:'')+(payment!=='all'?' · '+payment:'')+'.';
 let totals={};
 s.forEach(x=>{let k=x.productName||'Unknown product';if(!totals[k])totals[k]={qty:0,sales:0,profit:0};totals[k].qty+=Number(x.qty||0);totals[k].sales+=Number(x.total||0);totals[k].profit+=Number(x.profit||0)});
 let productRows=Object.entries(totals).sort((a,b)=>a[0].localeCompare(b[0]));
 document.getElementById('allProducts').innerHTML=productRows.length?productRows.map(([n,v])=>`<div class="report-table-row"><div><b>${esc(n)}</b><div class="report-small">${v.qty} units sold · Profit ${money(v.profit)}</div></div><strong>${money(v.sales)}</strong></div>`).join(''):'<div class="empty">No products match these filters.</div>';
 let top=Object.entries(totals).sort((a,b)=>b[1].qty-a[1].qty).slice(0,5);
 document.getElementById('topProducts').innerHTML=top.length?top.map(([n,v],i)=>`<div class="report-table-row"><div><b>${i+1}. ${esc(n)}</b><div class="report-small">${v.qty} units sold · Profit ${money(v.profit)}</div></div><strong>${money(v.sales)}</strong></div>`).join(''):'<div class="empty">No sales match these filters.</div>';
 let days={};
 s.forEach(x=>{let d=x.date||'Undated';if(!days[d])days[d]={sales:0,profit:0,qty:0};days[d].sales+=Number(x.total||0);days[d].profit+=Number(x.profit||0);days[d].qty+=Number(x.qty||0)});
 let daily=Object.entries(days).sort((a,b)=>b[0].localeCompare(a[0]));
 document.getElementById('dailyPerformance').innerHTML=daily.length?daily.map(([d,v])=>`<div class="report-table-row"><div><b>${esc(d)}</b><div class="report-small">${v.qty} units · Profit ${money(v.profit)}</div></div><strong>${money(v.sales)}</strong></div>`).join(''):'<div class="empty">No sales match these filters.</div>';
 let sort=document.getElementById('reportSalesSort')?.value||'date-desc',ordered=[...s];
 ordered.sort((a,b)=>sort==='date-asc'?(a.date||'').localeCompare(b.date||''):sort==='amount-desc'?Number(b.total)-Number(a.total):sort==='amount-asc'?Number(a.total)-Number(b.total):sort==='product-asc'?(a.productName||'').localeCompare(b.productName||''):(b.date||'').localeCompare(a.date||''));
 document.getElementById('reportSalesList').innerHTML=ordered.length?ordered.map(x=>`<div class="report-table-row"><div><b>${esc(x.productName)} × ${x.qty}</b><div class="report-small">${esc(x.date||'Undated')} · ${esc(x.payment||'')} · Profit ${money(x.profit)}</div></div><strong>${money(x.total)}</strong></div>`).join(''):'<div class="empty">No individual sales match these filters.</div>';
}

function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function show(title,html){document.getElementById('dlgTitle').textContent=title;document.getElementById('dlgBody').innerHTML=html;document.getElementById('dlg').showModal()}

function openProduct(x={}){
 show(x.name?'Edit product':'Add product',`<form id="prodForm"><label>Product name</label><input name="name" required value="${esc(x.name||'')}"><div class="formgrid"><div><label>Buying price (KSh)</label><input name="buy" type="number" min="0" step=".01" value="${x.buy??''}"></div><div><label>Selling price (KSh)</label><input name="sell" type="number" min="0" step=".01" value="${x.sell??''}"></div><div><label>Current quantity</label><input name="qty" type="number" min="0" step="1" value="${x.qty??0}"></div><div><label>Low-stock alert at</label><input name="low" type="number" min="0" value="${x.low??2}"></div></div><button class="btn yellow" type="submit">Save product</button></form>`);
 document.getElementById('prodForm').onsubmit=async e=>{
  e.preventDefault();let f=new FormData(e.target),d={name:f.get('name').trim(),buy:Number(f.get('buy'))||0,sell:Number(f.get('sell'))||0,qty:Number(f.get('qty'))||0,low:Number(f.get('low'))||0};
  await save('product',d,x._id);document.getElementById('dlg').close();
 };
}
function editProduct(id){let x=byId(id);openProduct({...x.data,_id:id})}
async function deleteProduct(id){if(confirm('Delete this product from inventory?'))await del(id)}

function openStockIn(id){
 let p=get('product');
 show('Add stock',`<form id="inForm"><label>Search and select product</label><input id="stockInProductSearch" type="search" placeholder="Type product name…" autocomplete="off" value="${id?esc((p.find(x=>x._id===id)||{}).name||''):''}" required><input type="hidden" name="pid" id="stockInProductId" value="${id||''}"><div id="stockInProductResults" class="product-results"></div><div class="formgrid"><div><label>Quantity received</label><input name="qty" type="number" min="1" required></div><div><label>Buying price per item (KSh)</label><input name="buy" type="number" min="0" step=".01"></div></div><label>Supplier / note (optional)</label><input name="note"><button class="btn yellow">Save stock in</button></form>`);
 let search=document.getElementById('stockInProductSearch'),results=document.getElementById('stockInProductResults'),pid=document.getElementById('stockInProductId');
 function showMatches(q=''){
  let matches=p.filter(x=>x.name.toLowerCase().includes(q.toLowerCase()));
  results.innerHTML=matches.length?matches.map(x=>`<button type="button" onclick="chooseStockInProduct('${x._id}')">${esc(x.name)} <span class="muted">— ${x.qty} in stock</span></button>`).join(''):'<div class="empty">No matching products.</div>';
  results.classList.remove('hidden');
 }
 window.chooseStockInProduct=id=>{let x=p.find(y=>y._id===id);if(!x)return;pid.value=id;search.value=x.name;results.classList.add('hidden')};
 search.onfocus=()=>showMatches(search.value);
 search.oninput=()=>{pid.value='';showMatches(search.value)};
 if(id){let selected=p.find(x=>x._id===id);if(selected)search.value=selected.name}
 showMatches(search.value);
 document.getElementById('inForm').onsubmit=async e=>{
  e.preventDefault();let f=new FormData(e.target),r=byId(f.get('pid'));
  if(!r){alert('Search for and select a product first.');search.focus();return}
  let qty=Number(f.get('qty')),buy=Number(f.get('buy'))||r.data.buy;
  await save('product',{...r.data,qty:r.data.qty+qty,buy},r.id);
  await save('purchase',{productName:r.data.name,qty,buy,total:qty*buy,note:f.get('note'),date:today()});
  document.getElementById('dlg').close();
 };
}
function stockInFor(id){openStockIn(id)}

function openSale(){
 let p=get('product');
 show('Record sale',`<form id="saleForm"><label>Search and select product</label><input id="saleProductSearch" type="search" placeholder="Type product name…" autocomplete="off" required><input type="hidden" name="pid" id="saleProductId"><div id="saleProductResults" class="product-results"></div><div class="formgrid"><div><label>Quantity sold</label><input name="qty" type="number" min="1" value="1" required></div><div><label>Selling price each (KSh)</label><input name="price" type="number" min="0" step=".01" required></div></div><label>Payment method</label><select name="payment"><option>Cash</option><option>M-Pesa</option><option>Bank</option><option>Credit</option></select><label>Date</label><input name="date" type="date" value="${today()}" required><button class="btn yellow">Save sale</button></form>`);
 let search=document.getElementById('saleProductSearch'),results=document.getElementById('saleProductResults'),pid=document.getElementById('saleProductId');
 function showMatches(q=''){
  let matches=p.filter(x=>x.name.toLowerCase().includes(q.toLowerCase()));
  results.innerHTML=matches.length?matches.map(x=>`<button type="button" onclick="chooseSaleProduct('${x._id}')">${esc(x.name)} <span class="muted">— ${x.qty} available</span></button>`).join(''):'<div class="empty">No matching products.</div>';
  results.classList.remove('hidden');
 }
 window.chooseSaleProduct=id=>{let x=p.find(y=>y._id===id);if(!x)return;pid.value=id;search.value=x.name;results.classList.add('hidden')};
 search.onfocus=()=>showMatches(search.value);
 search.oninput=()=>{pid.value='';showMatches(search.value)};
 showMatches();
 document.getElementById('saleForm').onsubmit=async e=>{
  e.preventDefault();let f=new FormData(e.target),r=byId(f.get('pid')),qty=Number(f.get('qty')),price=Number(f.get('price'));
  if(!r){alert('Search for and select a product first.');search.focus();return}
  if(qty>r.data.qty){alert('Not enough stock. Available: '+r.data.qty);return}
  let cost=Number(r.data.buy)||0,total=qty*price,profit=total-qty*cost;
  await save('product',{...r.data,qty:r.data.qty-qty},r.id);
  await save('sale',{productId:r.id,productName:r.data.name,qty,price,cost,total,profit,payment:f.get('payment'),date:f.get('date'),created:new Date().toISOString()});
  document.getElementById('dlg').close();
 };
}

function editExpense(id){let r=byId(id);if(r&&r.type==='expense')openExpense({...r.data,_id:id})}
function openExpense(x={}){
 show(x._id?'Edit expense':'Record expense',`<form id="expForm"><label>Expense name</label><input name="name" required placeholder="e.g. Transport, rent" value="${esc(x.name||'')}"><div class="formgrid"><div><label>Amount (KSh)</label><input name="amount" type="number" min="1" step=".01" value="${x.amount??''}" required></div><div><label>Date</label><input name="date" type="date" value="${x.date||today()}" required></div></div><label>Note (optional)</label><input name="note" value="${esc(x.note||'')}"><button class="btn yellow">${x._id?'Save changes':'Save expense'}</button></form>`);
 document.getElementById('expForm').onsubmit=async e=>{
  e.preventDefault();let f=new FormData(e.target);
  await save('expense',{name:f.get('name').trim(),amount:Number(f.get('amount')),date:f.get('date'),note:f.get('note')},x._id);
  document.getElementById('dlg').close();
 };
}

function exportData(){
 let blob=new Blob([JSON.stringify({app:'GSTAR ELECTRONICS',version:1,exported:new Date().toISOString(),records:records.filter(x=>x.type!=='__deleted')},null,2)],{type:'application/json'});
 download(blob,'gstar-backup-'+today()+'.json');
}

function importData(e){
 let file=e.target.files[0];if(!file)return;
 let r=new FileReader();
 r.onload=async()=>{
  try{
   let j=JSON.parse(r.result);if(!Array.isArray(j.records))throw Error('Invalid backup');
   if(!confirm('Restore backup? This replaces all current local records.'))return;
   let existing=await all();
   let incomingIds=new Set(j.records.map(x=>x.id));
   let tx=db.transaction(STORE,'readwrite'),st=tx.objectStore(STORE);
   st.clear();
   for(let old of existing){
    if(!incomingIds.has(old.id)){
     st.put({...old,type:'__deleted',data:{},updated_at:new Date().toISOString(),dirty:true});
    }
   }
   j.records.forEach(x=>st.put({...x,updated_at:new Date().toISOString(),dirty:true}));
   tx.oncomplete=()=>{refresh();scheduleCloudSync();alert('Backup restored.')};
  }catch(err){alert('Could not restore: '+err.message)}
 };
 r.readAsText(file);
}

function exportCSV(){
 let p=get('product'),rows=[['Product','Buying price','Selling price','Quantity','Low stock'],...p.map(x=>[x.name,x.buy,x.sell,x.qty,x.low])];
 let csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n');
 download(new Blob([csv],{type:'text/csv'}),'gstar-stock-'+today()+'.csv');
}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();URL.revokeObjectURL(a.href)}

async function clearAll(){
 if(!confirm('This permanently clears all app records, including cloud records after sync. Download a backup first. Continue?'))return;
 let rows=await all();
 for(let r of rows)await put({...r,type:'__deleted',data:{},updated_at:new Date().toISOString(),dirty:true});
 await refresh();scheduleCloudSync();
}

function net(){
 let online=navigator.onLine;
 document.getElementById('netDot').style.background=online?'#22c55e':'#ef4444';
 document.getElementById('netText').textContent=online?'Online':'Offline';
 document.getElementById('connectionState').textContent=online?'Online':'Offline';
}
window.addEventListener('online',()=>{net();scheduleCloudSync()});
window.addEventListener('offline',net);

function cloudConfig(){return {url:localStorage.getItem('sbUrl'),key:localStorage.getItem('sbKey')}}

function saveCloud(){
 let u=document.getElementById('sbUrl').value.trim(),k=document.getElementById('sbKey').value.trim();
 if(!u||!k){alert('Enter the Supabase URL and anon/public key.');return}
 localStorage.setItem('sbUrl',u);localStorage.setItem('sbKey',k);
 document.getElementById('cloudMsg').textContent='Settings saved on this phone. Sign in to connect cloud sync.';
 initCloud();
}

function initCloud(){
 let c=cloudConfig();
 if(c.url&&c.key&&window.supabase){
  supa=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true}});
  supa.auth.getSession().then(({data})=>{
   cloudUser=data.session?.user||null;
   document.getElementById('cloudMsg').textContent=cloudUser?'Signed in as '+cloudUser.email:'Cloud configured. Sign in to sync.';
   if(cloudUser)scheduleCloudSync();
  });
 }
}

async function cloudLogin(){
 if(!supa){initCloud();if(!supa){alert('Save your Supabase settings first.');return}}
 let email=document.getElementById('sbEmail').value.trim(),password=document.getElementById('sbPassword').value;
 if(!email||!password){alert('Enter your email and password.');return}
 let {data,error}=await supa.auth.signInWithPassword({email,password});
 if(error){document.getElementById('cloudMsg').textContent=error.message;return}
 cloudUser=data.user;
 document.getElementById('cloudMsg').textContent='Signed in. Starting sync…';
 await syncNow();
}

async function syncNow(){
 if(syncing){syncQueued=true;return;}
 if(!supa||!cloudUser){
  document.getElementById('cloudMsg').textContent='Configure cloud sync and sign in first.';
  return;
 }
 syncing=true;
 syncQueued=false;
 document.getElementById('cloudMsg').textContent='Syncing…';
 try{
  let local=await all();
  let pending=local.filter(x=>x.dirty);
  if(pending.length){
   let payload=pending.map(x=>({id:x.id,user_id:cloudUser.id,type:x.type,data:x.data,updated_at:x.updated_at}));
   let {error}=await supa.from('gstar_records').upsert(payload,{onConflict:'id'});
   if(error)throw error;
   let afterPush=await all();
   for(let p of pending){
    let current=afterPush.find(x=>x.id===p.id);
    if(current&&current.updated_at===p.updated_at){
     await put({...current,dirty:false});
    }
   }
  }
  let {data,error}=await supa.from('gstar_records').select('*').eq('user_id',cloudUser.id);
  if(error)throw error;
  // Re-read local state AFTER the cloud fetch. `latest` taken earlier is stale:
  // a Delete tapped while the fetch was in flight would otherwise be overwritten.
  let latest=await all();
  for(let x of data||[]){
   let fresh=await all();
   let current=fresh.find(y=>y.id===x.id);
   // Tombstone or unsynced local edit always wins over the cloud copy.
   if(current&&(current.type==='__deleted'||current.dirty))continue;
   // If cloud holds a tombstone, apply it locally too, even if local copy is older.
   if(x.type==='__deleted'){
    if(current)await put({...current,type:'__deleted',data:{},updated_at:x.updated_at,dirty:false});
    else await put({id:x.id,type:'__deleted',data:{},updated_at:x.updated_at,dirty:false});
    continue;
   }
   if(!current||new Date(x.updated_at)>new Date(current.updated_at)){
    await put({id:x.id,type:x.type,data:x.data,updated_at:x.updated_at,dirty:false});
   }
  }
  {
   const _done=async()=>{
   await refresh();
   localStorage.setItem('lastSync',new Date().toISOString());
   document.getElementById('lastSync').textContent=new Date().toLocaleString();
   document.getElementById('syncText').textContent='Cloud synced';
   document.getElementById('cloudMsg').textContent='Sync complete. '+(data?.length||0)+' cloud records checked.';
   syncing=false;
   if(syncQueued)scheduleCloudSync();
  };
  await _done();
  }
  // download phase runs as individual puts above, so no tx error handler needed
 }catch(e){
  syncing=false;
  document.getElementById('cloudMsg').textContent='Sync failed: '+e.message+' — local data is safe on this phone.';
 }
}

async function init(){
 await openDB();
 records=await all();
 if(!records.length){
  let restored=false;
  try{
   if(location.protocol.startsWith('http')){
    let response=await fetch('./gstar-initial-data.json',{cache:'no-store'});
    if(response.ok){
     let backup=await response.json();
     if(backup.app==='GSTAR ELECTRONICS'&&Array.isArray(backup.records)){
      for(const item of backup.records)await put({...item,dirty:true});
      restored=true;localStorage.setItem('gstarInitialBackupLoaded','yes');
     }
    }
   }
  }catch(error){console.warn('Bundled backup could not be loaded:',error)}
  if(!restored){
   for(let [name,buy] of seed)await put({id:uid(),type:'product',data:{name,buy:buy||0,sell:0,qty:0,low:2},updated_at:new Date().toISOString(),dirty:true});
  }
 }
 await refresh();
 net();
 document.getElementById('lastSync').textContent=localStorage.getItem('lastSync')?new Date(localStorage.getItem('lastSync')).toLocaleString():'Not synced yet';
 document.getElementById('sbUrl').value=localStorage.getItem('sbUrl')||'';
 document.getElementById('sbKey').value=localStorage.getItem('sbKey')||'';
 initCloud();
 if(location.protocol.startsWith('http')&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
init();
