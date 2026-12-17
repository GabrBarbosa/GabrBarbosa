// Gera os cards SVG (claro e escuro) e o README a partir de config.json e calendar.json.
import fs from 'node:fs'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
const D = import.meta.dirname, C = JSON.parse(fs.readFileSync(D + '/config.json')), OUT = D + '/cards';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
const dias = JSON.parse(fs.readFileSync(D + '/calendar.json')).data.viewer.contributionsCollection.contributionCalendar;
const T = {
  dark:  { bg:'#0a101c', bd:'#1c2b45', vazio:'#132036', fg:'#e6edf3', mut:'#8b9bb4', ac:'#58a6ff', r:['#0f2f66','#1650b0','#1f6feb','#58a6ff','#b6dcff'], foto:['#1a3566','#1c4690','#1c5cc4','#2f81f7','#79b8ff','#d2e8ff'], hot:'#ffa657' },
  light: { bg:'#f4f8ff', bd:'#cfdff5', vazio:'#dde8f7', fg:'#14213a', mut:'#52647f', ac:'#1f6feb', r:['#b9d7fd','#84b6fb','#4a90f5','#1f6feb','#0b3f9c'], foto:['#0b2f75','#1551b8','#3b82ee','#7fb1f8','#b7d4fb','#d9e8fc'], hot:'#d4570a' } };
const W = 880, esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sq = (x,y,s,f,c='',d=0,w=s) => `<rect x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" width="${w}" height="${s}" rx="${s>9?2.5:1}" fill="${f}"${c?` class="${c}" style="animation-delay:${d.toFixed(2)}s"`:''}/>`;
const tx = (x,y,s,f,t,o='') => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" ${o}>${t}</text>`;
const at = d => `class="t" style="animation-delay:${d.toFixed(2)}s"`;
const CSS = `text{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace}
.q{animation:q 16s infinite both}.n{animation:n 16s infinite both}.t{animation:t .5s both}.d{animation:d 16s infinite both}.l{animation:l 2.4s linear both}
@keyframes q{0%{opacity:0}2%,92%{opacity:1}95%,100%{opacity:0}}
@keyframes n{0%,4%{opacity:1}14%,94%{opacity:0}100%{opacity:1}}
@keyframes d{0%{opacity:0;transform:translateY(-26px)}2.5%,92%{opacity:1;transform:none}95%,100%{opacity:0;transform:none}}
@keyframes t{from{opacity:0}to{opacity:1}}@keyframes l{from{stroke-dashoffset:400}to{stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.n{opacity:0}}`;
const card = (w,h,p,alt,b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(alt)}"><style>${CSS}</style><rect x=".5" y=".5" width="${w-1}" height="${h-1}" rx="10" fill="${p.bg}" stroke="${p.bd}"/>${b}</svg>`;
const titulo = (p,a,b,dir='') => sq(24,23,12,p.ac) + tx(46,34,16,p.fg,a,'font-weight="700"') + tx(46+a.length*9.64+14,34,15,p.mut,esc(b)) + (dir?tx(W-24,34,14,p.mut,esc(dir),'text-anchor="end"'):'');

// --- foto: PNG RGB 8 bits -> grade 40x40
function foto() {
  const b = fs.readFileSync(D + '/avatar.png'); let i = 8, w, h, bpp, z = [];
  while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString('latin1', i+4, i+8), d = b.subarray(i+8, i+8+n);
    if (t==='IHDR') { w=d.readUInt32BE(0); h=d.readUInt32BE(4); bpp=d[9]===6?4:3; } if (t==='IDAT') z.push(d); i += n+12; }
  const raw = zlib.inflateSync(Buffer.concat(z)), st = w*bpp, px = Buffer.alloc(st*h);
  for (let y=0;y<h;y++) { const f = raw[y*(st+1)]; for (let x=0;x<st;x++) {
    const a=x>=bpp?px[y*st+x-bpp]:0, u=y?px[(y-1)*st+x]:0, c=x>=bpp&&y?px[(y-1)*st+x-bpp]:0, pa=Math.abs(u-c), pb=Math.abs(a-c), pc=Math.abs(a+u-2*c);
    px[y*st+x] = raw[y*(st+1)+1+x] + [0,a,u,(a+u)>>1,pa<=pb&&pa<=pc?a:pb<=pc?u:c][f]; } }
  // fundo: preenche a partir das bordas enquanto o pixel for azulado
  const bg = new Uint8Array(w*h), q = []; const az = k => px[k*bpp+2]-px[k*bpp] > 45; // 45 separa o fundo sem entrar na gravata azul
  for (let k=0;k<w;k++) q.push(k); for (let y=0;y<h;y++) q.push(y*w, y*w+w-1);
  while (q.length) { const k=q.pop(); if (k<0||k>=w*h||bg[k]||!az(k)) continue; bg[k]=1; if (k%w) q.push(k-1); if (k%w<w-1) q.push(k+1); q.push(k-w,k+w); }
  const {x:cx,y:cy,lado} = C.recorteFoto, N=40, g=[];
  for (let r=0;r<N;r++) for (let c=0;c<N;c++) { let s=0,m=0,f=0;
    for (let y=cy+r*lado/N|0;y<cy+(r+1)*lado/N;y++) for (let x=cx+c*lado/N|0;x<cx+(c+1)*lado/N;x++) { if (x>=w||y>=h) continue; m++; const k=y*w+x; if (bg[k]) {f++;continue;} s+=.2126*px[k*bpp]+.7152*px[k*bpp+1]+.0722*px[k*bpp+2]; }
    g.push(f>m/2 ? -1 : s/(m-f)); }
  // nitidez: realça cada célula contra a média das vizinhas, para olhos e óculos não sumirem
  const n = g.map((v,i)=>{ if (v<0) return v; let s=0,k=0; for (let dr=-1;dr<=1;dr++) for (let dc=-1;dc<=1;dc++) { const rr=(i/N|0)+dr, cc=i%N+dc, j=rr*N+cc; if (rr<0||cc<0||rr>=N||cc>=N||g[j]<0) continue; s+=g[j]; k++; } return v+.9*(v-s/k); });
  // tons por faixa: cada um dos 6 tons cobre uma fatia da figura, em vez de limites fixos
  const o = n.filter(v=>v>=0).sort((a,b)=>a-b), th = [.3,.45,.6,.76,.9].map(p=>o[Math.floor(p*(o.length-1))]);
  return n.map(v=>v<0?-1:th.filter(t=>v>=t).length);
}
const F = foto();
const G = { G:['01110','10001','10000','10111','10001','10001','01110'],A:['01110','10001','10001','11111','10001','10001','10001'],B:['11110','10001','10001','11110','10001','10001','11110'],R:['11110','10001','10001','11110','10100','10010','10001'],I:['111','010','010','010','010','010','111'],E:['11111','10000','10000','11110','10000','10000','11111'],L:['10000','10000','10000','10000','10000','10000','11111'] };

const cards = {
  header(p) { seed=7; let b=''; const lote={};
    F.forEach((v,i)=>{ const x=24+(i%40)*5.2, y=24+(i/40|0)*5.2; const k=(v<0?'v':v)+'_'+(rnd()*14|0); (lote[k]??=[]).push(`M${x.toFixed(1)} ${y.toFixed(1)}h4.4v4.4h-4.4z`); });
    
    for (const [k,d] of Object.entries(lote)) { const [n,t]=k.split('_'); b+=n==='v'?`<path fill="${p.vazio}" d="${d.join('')}"/>`:`<path class="q" style="animation-delay:${(t*.11).toFixed(2)}s" fill="${p.foto[n]}" d="${d.join('')}"/>`; }
    const on=new Set(); let c0=2; for (const L of C.nome) { G[L].forEach((l,r)=>[...l].forEach((v,c)=>v==='1'&&on.add((c0+c)+','+(r+2)))); c0+=G[L][0].length+1; }
    for (let c=0;c<43;c++) for (let r=0;r<11;r++) { const x=258+c*13.9, y=22+r*13.9; b+=sq(x,y,11.5,p.vazio); if (rnd()<.45) b+=sq(x,y,11.5,p.r[rnd()*4|0],'n',rnd()*.6); if (on.has(c+','+r)) b+=sq(x,y,11.5,rnd()<.22?p.r[3]:p.r[2],'q',.7+rnd()*1.6); }
    b+=tx(258,205,18,p.fg,esc(C.cargo),'font-weight="700"')+tx(258,230,15,p.mut,esc(C.foco+' · '+C.local));
    return card(W,256,p,`${C.nome}, ${C.cargo}, ${C.foco}, ${C.local}`,b); },
  sobre(p) { const n=C.sobre.length; let b=titulo(p,'sobre','git log --graph'), y0=70;
    b+=`<line x1="32" y1="${y0}" x2="32" y2="${y0+(n-1)*32}" stroke="${p.r[2]}" stroke-width="2" stroke-dasharray="400" class="l"/>`;
    C.sobre.forEach(([m,d],i)=>{ const y=y0+i*32, h=crypto.createHash('sha1').update(m).digest('hex').slice(0,7); b+=`<g ${at(.2+i*.38)}><rect x="26" y="${y-6}" width="12" height="12" rx="2.5" fill="${i?p.r[2]:p.bg}" stroke="${p.r[2]}" stroke-width="2"/>`+`<text x="54" y="${y+5}" font-size="15"><tspan fill="${p.mut}">${h}</tspan>${i?'':`<tspan fill="${p.ac}" font-weight="700"> (HEAD)</tspan>`}<tspan fill="${p.fg}"> ${esc(m)}</tspan></text>`+tx(W-24,y+5,14,p.mut,d,'text-anchor="end"')+'</g>'; });
    return card(W,y0+n*32,p,'Sobre: '+C.sobre.map(s=>s[0]).join('; '),b); },
  projetos(p) { return card(W,54,p,'Projetos',titulo(p,'projetos','páginas em que trabalho na ISESMT','clique para abrir')); },
  stack(p) { let b=titulo(p,'stack','o que uso no dia a dia'); const w=96.5, g=8.6;
    C.stack.forEach(([i,n,c],k)=>{ const x=24+(k%8)*(w+g), y=54+(k/8|0)*96, d=/ d="([MmLlHhVvCcSsQqTtAaZz0-9\s.,+\-eE]+)"/.exec(fs.readFileSync(`${D}/icons/${i}.svg`,'utf8'))[1];
      const cor=c==='fg'?p.fg:(p===T.light&&c==='#F7DF1E'?'#b89b00':p===T.light&&c==='#61DAFB'?'#0f8fb3':c);
      b+=`<g ${at(.1+k*.1)}><rect x="${x.toFixed(1)}" y="${y}" width="${w}" height="86" rx="8" fill="${p.vazio}" opacity=".7"/><path transform="translate(${(x+w/2-15).toFixed(1)} ${y+14}) scale(1.25)" fill="${cor}" d="${d}"/>`+tx((x+w/2).toFixed(1),y+68,13,p.fg,n,'text-anchor="middle"')+'</g>'; });
    return card(W,256,p,'Stack: '+C.stack.map(s=>s[1]).join(', '),b); },
  atividade(p) { let b=titulo(p,'atividade','últimos 12 meses no GitHub'); const pt=832/dias.weeks.length, Y=158; let ult=-9;
    [[dias.totalContributions.toLocaleString('pt-BR'),'contribuições'],[C.pullRequests,'pull requests criados'],[D1.length,'dias com contribuição'],[seq.n,'dias na maior sequência']].forEach(([v,l],i)=>{ b+=`<g ${at(.2+i*.25)}>`+tx(24+i*212,92,34,i===3?p.hot:p.ac,v,'font-weight="700"')+tx(24+i*212,114,14,p.mut,l)+'</g>'; });
    dias.weeks.forEach((w,c)=>{ const m=+w.contributionDays[0].date.slice(5,7); if (c&&m!==+dias.weeks[c-1].contributionDays[0].date.slice(5,7)&&c-ult>2) { b+=tx((24+c*pt).toFixed(1),Y-10,12,p.mut,['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][m-1]); ult=c; }
      w.contributionDays.forEach(d=>{ const r=new Date(d.date+'T12:00Z').getUTCDay(), x=24+c*pt, y=Y+r*pt, v=d.contributionCount, s=+(pt-2.6).toFixed(1); b+=sq(x,y,s,p.vazio); if (v) b+=sq(x,y,s,p.r[v<4?0:v<9?1:v<20?2:v<45?3:4],'q',.1+c*.025+r*.02); const k=seq.d.indexOf(d.date); if (k>=0) b+=sq(x,y,s,p.hot,'q',2+k*.13); }); });
    return card(W,284,p,`${dias.totalContributions} contribuições em 12 meses, ${C.pullRequests} pull requests, ${D1.length} dias com contribuição, maior sequência de ${seq.n} dias`,b); },
};
for (const j of C.projetos) cards['projeto-'+j.id] = p => { const jpg=fs.readFileSync(`${D}/prints/${j.id}.jpg`).toString('base64');
  const b=`<clipPath id="c"><rect x="12" y="12" width="404" height="228" rx="7"/></clipPath><image clip-path="url(#c)" x="12" y="12" width="404" height="252.5" href="data:image/jpeg;base64,${jpg}"/><rect x="12" y="12" width="404" height="228" rx="7" fill="none" stroke="${p.bd}"/>`
  +tx(16,272,18,p.fg,j.nome,'font-weight="700"')+tx(412,272,16,p.ac,'↗','text-anchor="end"')+tx(16,298,14.5,p.mut,j.desc[0])+tx(16,318,14.5,p.mut,j.desc[1])+tx(16,346,13.5,p.ac,j.tech); return card(428,364,p,`${j.nome}: ${j.desc.join(' ')}`,b); };
for (const [i,n] of C.links) cards['link-'+i] = p => { const d=/ d="([^"]+)"/.exec(fs.readFileSync(`${D}/icons/${i}.svg`,'utf8'))[1]; return card(290,48,p,n,`<path transform="translate(18 14) scale(.83)" fill="${p.ac}" d="${d}"/>`+tx(50,29,15,p.fg,n)); };

const all = dias.weeks.flatMap(w=>w.contributionDays), D1 = all.filter(d=>d.contributionCount), ano = all.at(-1).date.slice(0,4), mes = Array(12).fill(0);
all.forEach(d=>{ if (d.date.startsWith(ano)) mes[+d.date.slice(5,7)-1]+=d.contributionCount; });
const seq={n:0,d:[]}; let a=[]; for (const d of all) { a=d.contributionCount?[...a,d.date]:[]; if (a.length>seq.n) Object.assign(seq,{n:a.length,d:a}); }
for (const [n,f] of Object.entries(cards)) for (const t of ['dark','light']) fs.writeFileSync(`${OUT}/${n}-${t}.svg`, f(T[t]));

const alt = n => /aria-label="([^"]*)"/.exec(fs.readFileSync(`${OUT}/${n}-dark.svg`,'utf8'))[1];
const pic = (n,w='100%') => `<picture><source media="(prefers-color-scheme: light)" srcset="profile/cards/${n}-light.svg"><img width="${w}" src="profile/cards/${n}-dark.svg" alt="${alt(n)}"></picture>`;
const P=C.projetos.map(j=>`<a href="${j.url}">${pic('projeto-'+j.id,'49%')}</a>`);
const md = [pic('header'),pic('sobre'),pic('projetos'),P[0]+'\n'+P[1],P[2]+'\n'+P[3],pic('stack'),pic('atividade'),C.links.map(([i,,u])=>`<a href="${u}">${pic('link-'+i,'290')}</a>`).join('\n')].map(x=>`<p align="center">\n${x}\n</p>`).join('\n\n')+'\n';
fs.writeFileSync(D+'/../README.md', md);

// prévia autocontida
const uri = (n,t) => 'data:image/svg+xml;base64,'+fs.readFileSync(`${OUT}/${n}-${t}.svg`).toString('base64');
const corpo = t => md.replace(/<picture>.*?profile\/cards\/([\w-]+)-dark\.svg"(.*?)><\/picture>/g,(m,n,r)=>`<img width="${/img width="([^"]+)"/.exec(m)[1]}" src="${uri(n,t)}"${r}>`);
fs.writeFileSync(D+'/../previa.html', `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prévia do perfil</title><style>body{margin:0;font:14px -apple-system,"Segoe UI",sans-serif;background:#0d1117;color:#e6edf3}body.light{background:#fff;color:#1f2328}main{max-width:896px;margin:0 auto;padding:20px 16px}.box{border:1px solid #30363d;border-radius:6px;padding:24px}.light .box{border-color:#d1d9e0}p{margin:0 0 12px}img{max-width:100%;vertical-align:middle}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;font:12px ui-monospace,monospace}button{font:inherit;padding:8px 12px;border-radius:6px;border:1px solid #30363d;background:#212830;color:inherit;cursor:pointer}.light button{background:#f6f8fa;border-color:#d1d9e0}.L{display:none}.light .L{display:block}.light .K{display:none}</style><body><main><div class="top"><span>${C.login} / README.md</span><button onclick="document.body.classList.toggle('light')">Alternar claro / escuro</button></div><div class="box K">${corpo('dark')}</div><div class="box L">${corpo('light')}</div></main></body></html>`);
console.log('ok', seq.n, seq.d[0], seq.d.at(-1), fs.readdirSync(OUT).map(f=>f+':'+(fs.statSync(OUT+'/'+f).size/1024|0)+'k').filter(f=>f.includes('dark')).join(' '));
