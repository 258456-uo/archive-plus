(() => {
"use strict";
const DB_NAME="archive-plus-db", STORE="state", KEY="main";
let db, state={works:[],blockedTags:[],settings:{font:"serif",size:19,line:1.9,theme:"cream"}}, currentId=null, currentChapter=0;
const $=id=>document.getElementById(id);
const escapeHTML=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function load(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readonly"),r=tx.objectStore(STORE).get(KEY);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error)})}
function save(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(state,KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function nav(view){document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id==="view-"+view));document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.view===view));if(view==="library")renderLibrary();if(view==="settings")renderBlocked();if(view==="reader")renderReader()}
function validAo3URL(value){try{const u=new URL(value);return (u.protocol==="https:"||u.protocol==="http:")&&u.hostname==="archiveofourown.org"&&/^\/works\/\d+/.test(u.pathname)}catch{return false}}
function normalizeWork(w){return {id:w.id||crypto.randomUUID(),title:w.title||"未命名作品",author:w.author||"未知作者",fandom:w.fandom||"",url:w.url||"",rating:w.rating||"Not Rated",status:w.status||"待读",tags:w.tags||[],chapters:w.chapters?.length?w.chapters:[{title:"正文",html:"<p>此作品尚无导入正文。请导入 HTML 文件，或前往 AO3 官方页面阅读。</p>"}],chapterIndex:w.chapterIndex||0,bookmarks:w.bookmarks||[],notes:w.notes||"",created:w.created||Date.now(),words:w.words||0,imported:w.imported||false}}
function renderLibrary(){
 const q=$("search").value.trim().toLowerCase(),status=$("status-filter").value,rating=$("rating-filter").value,min=+$("words-filter").value,hide=$("hide-blocked").checked,sort=$("sort-filter").value;
 let works=state.works.filter(w=>(!q||[w.title,w.author,w.fandom,...w.tags].join(" ").toLowerCase().includes(q))&&(!status||w.status===status)&&(!rating||w.rating===rating)&&w.words>=min&&(!hide||!w.tags.some(t=>state.blockedTags.some(b=>b.toLowerCase()===t.toLowerCase()))));
 works.sort(sort==="title"?(a,b)=>a.title.localeCompare(b.title):sort==="progress"?(a,b)=>progress(b)-progress(a):(a,b)=>b.created-a.created);
 $("work-count").textContent=`${works.length} 篇`;$("empty-library").hidden=works.length>0;
 $("work-list").innerHTML=works.map(w=>`<article class="work-card"><h3>${escapeHTML(w.title)}</h3><p class="meta">${escapeHTML(w.author)} · ${escapeHTML(w.fandom||"未填写 Fandom")}</p><p class="meta">${escapeHTML(w.rating)} · ${w.words? w.words.toLocaleString()+" 字":"字数未知"} · ${w.chapters.length} 章</p><div class="chips">${w.tags.map(t=>`<span class="chip">${escapeHTML(t)}</span>`).join("")}</div><p class="meta">阅读进度 ${progress(w)}%</p><div class="card-actions"><button class="primary" data-open="${w.id}">开始阅读</button><button class="soft" data-status="${w.id}">${escapeHTML(w.status)}</button><button class="soft" data-delete="${w.id}" aria-label="删除作品">删除</button></div>${w.url?`<p><a href="${escapeHTML(w.url)}" target="_blank" rel="noopener noreferrer">在 AO3 官方页面打开 ↗</a></p>`:""}</article>`).join("");
}
function progress(w){return Math.round(((w.chapterIndex||0)+(w.status==="已读完"?1:0))/Math.max(1,w.chapters.length)*100)}
function renderBlocked(){$("blocked-list").innerHTML=state.blockedTags.map(t=>`<span class="chip">${escapeHTML(t)} <button data-unblock="${escapeHTML(t)}" aria-label="移除">×</button></span>`).join("")||'<span class="muted tiny">暂未屏蔽标签</span>'}
function renderReader(){
 const w=state.works.find(x=>x.id===currentId);$("reader-empty").hidden=!!w;$("reader-content").hidden=!w;if(!w)return;
 currentChapter=Math.min(w.chapterIndex||0,w.chapters.length-1);$("reader-title").textContent=w.title;$("reader-meta").textContent=`${w.author} · ${w.fandom||"Fandom 未填写"}`;
 $("chapter-select").innerHTML=w.chapters.map((c,i)=>`<option value="${i}" ${i===currentChapter?"selected":""}>${escapeHTML(c.title||"第 "+(i+1)+" 章")}</option>`).join("");
 const chapter=w.chapters[currentChapter];$("reader-body").innerHTML=chapter.html||"<p>本章没有可显示的正文。</p>";$("progress-bar").style.width=progress(w)+"%";$("progress-label").textContent=progress(w)+"%";
 $("bookmark-toggle").textContent=w.bookmarks.includes(currentChapter)?"★ 已收藏本章":"☆ 收藏本章";$("prev-chapter").disabled=currentChapter===0;$("next-chapter").textContent=currentChapter===w.chapters.length-1?"完成阅读":"下一章 →";$("work-notes").value=w.notes||"";
 applySettings();
}
function applySettings(){const s=state.settings;const fonts={serif:'Literata, Georgia, serif',sans:'system-ui, sans-serif',mono:'ui-monospace, monospace'};const themes={cream:["#fffcf6","#634b37"],parchment:["#eadbbc","#5e4934"],white:["#ffffff","#493f36"],night:["#302d2a","#eee1d0"]};const [bg,ink]=themes[s.theme]||themes.cream;document.documentElement.style.setProperty("--reader-bg",bg);document.documentElement.style.setProperty("--reader-ink",ink);document.documentElement.style.setProperty("--reader-font",fonts[s.font]);document.documentElement.style.setProperty("--reader-size",s.size+"px");document.documentElement.style.setProperty("--reader-line",s.line)}
async function update(){await save();renderLibrary()}
function addWork(w){state.works.unshift(normalizeWork(w));return update()}
function parseHTML(file,text){
 const doc=new DOMParser().parseFromString(text,"text/html");
 const title=doc.querySelector("h2.title, #work h2.title, title")?.textContent?.trim()||file.name.replace(/\.html?$/i,"");
 const author=doc.querySelector("a[rel=author], .byline a")?.textContent?.trim()||"未知作者";
 const fandom=[...doc.querySelectorAll("dd.fandom a, .fandom a")].map(x=>x.textContent.trim()).join(", ");
 const tags=[...doc.querySelectorAll("dd.relationship a, dd.character a, dd.freeform a")].map(x=>x.textContent.trim()).filter(Boolean);
 const rating=doc.querySelector("dd.rating")?.textContent?.trim()||"Not Rated";
 const chapters=[];
 const bodies=[...doc.querySelectorAll("#chapters .userstuff, #workskin .userstuff, .chapter .userstuff")];
 if(bodies.length){bodies.forEach((el,i)=>{const heading=el.closest(".chapter")?.querySelector("h3.title")?.textContent?.trim()||`第 ${i+1} 章`;chapters.push({title:heading,html:sanitizeHTML(el.innerHTML)})})}
 else {const el=doc.querySelector("#workskin, #chapters, .userstuff");if(el)chapters.push({title:"正文",html:sanitizeHTML(el.innerHTML)})}
 if(!chapters.length)throw new Error("无法识别正文结构。请尝试从 AO3 下载 HTML 格式的作品文件。");
 const words=(doc.body.innerText.match(/\b[\p{L}\p{N}]+\b/gu)||[]).length;
 return {title,author,fandom,tags,rating,chapters,words,imported:true,url:""};
}
function sanitizeHTML(html){const doc=new DOMParser().parseFromString(html,"text/html");doc.querySelectorAll("script,style,iframe,object,embed,form,button,input,video,audio").forEach(x=>x.remove());doc.querySelectorAll("*").forEach(el=>[...el.attributes].forEach(a=>{if(/^on/i.test(a.name)||((a.name==="href"||a.name==="src")&&/^\s*javascript:/i.test(a.value)))el.removeAttribute(a.name)}));return doc.body.innerHTML}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>nav(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>nav(b.dataset.go)));
["search","status-filter","rating-filter","sort-filter","words-filter","hide-blocked"].forEach(id=>$(id).addEventListener("input",renderLibrary));
$("work-list").addEventListener("click",async e=>{const open=e.target.closest("[data-open]"),del=e.target.closest("[data-delete]"),st=e.target.closest("[data-status]");if(open){currentId=open.dataset.open;const w=state.works.find(x=>x.id===currentId);w.status="正在阅读";await save();nav("reader")}if(del&&confirm("确定从本地书架删除这篇作品？")){state.works=state.works.filter(w=>w.id!==del.dataset.delete);await update()}if(st){const w=state.works.find(x=>x.id===st.dataset.status);w.status=({"待读":"正在阅读","正在阅读":"已读完","已读完":"待读"})[w.status]||"待读";await update()}});
$("url-form").addEventListener("submit",async e=>{e.preventDefault();const url=$("work-url").value.trim();if(!validAo3URL(url)){toast("请输入有效的 AO3 works 链接");return}await addWork({url,title:$("url-title").value.trim(),author:$("url-author").value.trim(),fandom:$("url-fandom").value.trim()});e.target.reset();toast("作品链接已保存到书架");nav("library")});
$("html-file").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const parsed=parseHTML(file,await file.text());await addWork(parsed);toast("HTML 作品已导入");nav("library")}catch(err){alert(err.message)}finally{e.target.value=""}});
$("chapter-select").addEventListener("change",async e=>{const w=state.works.find(x=>x.id===currentId);w.chapterIndex=+e.target.value;currentChapter=w.chapterIndex;await save();renderReader()});
$("prev-chapter").addEventListener("click",async()=>moveChapter(-1));
$("next-chapter").addEventListener("click",async()=>{const w=state.works.find(x=>x.id===currentId);if(currentChapter===w.chapters.length-1){w.status="已读完";await save();toast("已标记为读完")}else await moveChapter(1)});
async function moveChapter(d){const w=state.works.find(x=>x.id===currentId);w.chapterIndex=Math.max(0,Math.min(w.chapters.length-1,currentChapter+d));currentChapter=w.chapterIndex;w.status="正在阅读";await save();renderReader();window.scrollTo({top:0,behavior:"smooth"})}
$("bookmark-toggle").addEventListener("click",async()=>{const w=state.works.find(x=>x.id===currentId),i=w.bookmarks.indexOf(currentChapter);if(i>=0)w.bookmarks.splice(i,1);else w.bookmarks.push(currentChapter);await save();renderReader()});
$("back-library").addEventListener("click",()=>nav("library"));
$("save-notes").addEventListener("click",async()=>{const w=state.works.find(x=>x.id===currentId);w.notes=$("work-notes").value;await save();toast("笔记已保存在本机")});
$("font-setting").addEventListener("change",e=>setSetting("font",e.target.value));$("size-setting").addEventListener("input",e=>{setSetting("size",+e.target.value);$("size-output").textContent=e.target.value+" px"});$("line-setting").addEventListener("input",e=>{setSetting("line",+e.target.value);$("line-output").textContent=e.target.value});$("theme-setting").addEventListener("change",e=>setSetting("theme",e.target.value));
async function setSetting(k,v){state.settings[k]=v;await save();applySettings()}
$("tag-form").addEventListener("submit",async e=>{e.preventDefault();const t=$("blocked-tag").value.trim();if(t&&!state.blockedTags.some(x=>x.toLowerCase()===t.toLowerCase()))state.blockedTags.push(t);$("blocked-tag").value="";await save();renderBlocked();toast("屏蔽标签已更新")});
$("blocked-list").addEventListener("click",async e=>{const b=e.target.closest("[data-unblock]");if(b){state.blockedTags=state.blockedTags.filter(t=>t!==b.dataset.unblock);await save();renderBlocked()}});
$("export-data").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="archive-plus-backup.json";a.click();URL.revokeObjectURL(a.href);$("backup-message").textContent="备份文件已生成。"});
$("backup-file").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const obj=JSON.parse(await f.text());if(!Array.isArray(obj.works)||!Array.isArray(obj.blockedTags))throw new Error();state=obj;state.settings ||= {font:"serif",size:19,line:1.9,theme:"cream"};await save();renderLibrary();renderBlocked();$("backup-message").textContent="备份已导入。"}catch{$("backup-message").textContent="文件格式不正确，未导入。"}e.target.value=""});
(async()=>{try{if(!("indexedDB" in window))throw new Error("浏览器不支持 IndexedDB");db=await openDB();const stored=await load();if(stored)state=stored;state.settings||={font:"serif",size:19,line:1.9,theme:"cream"};renderLibrary();renderBlocked();$("font-setting").value=state.settings.font;$("size-setting").value=state.settings.size;$("size-output").textContent=state.settings.size+" px";$("line-setting").value=state.settings.line;$("line-output").textContent=state.settings.line;$("theme-setting").value=state.settings.theme;applySettings();if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});}catch(e){alert("Archive+ 初始化失败："+e.message+"。请使用本地服务器打开，不要直接预览文件。")}})();
})();