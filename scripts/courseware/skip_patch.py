"""«Saltar por ahora»: el alumno puede saltar una actividad difícil y seguir, pero el tema
(y el R.A.) NO se da por terminado hasta que la resuelva. Las saltadas se ven como pendientes.

Solo se activa cuando la plataforma abre el material con ?saltar=1 (ver src/data/skip-activities.js).
Sin ese parámetro el material funciona igual que antes (niveles en orden).

Uso: python3 scripts/courseware/skip_patch.py public/courses/asin-ra21-material.html ...
Es idempotente.
"""
import re
import sys
from pathlib import Path

HELPERS = r'''<script id="aula-saltar">
var SKIP=/[?&]saltar=1(&|$)/.test(location.search);
function skd(i){return SKIP&&ST.skp&&ST.skp[i]&&!ST[i]?true:false}
function skip(i){if(!ST.skp)ST.skp={};ST.skp[i]=1;sv()}
function skl(id){var S=SC(id);return S?acts(S).filter(skd):[]}
function skn(id){return skl(id).length}
function skAll(){var r=[];ORDER.forEach(function(id){skl(id).forEach(function(i){r.push([id,i])})});return r}
function skBtns(list){return list.map(function(x){var C=CH[x[0]];return '<button class="btn ghost sm" data-sks="'+x[0]+'" data-ski="'+x[1]+'">'+(C?C.k+': ':'')+titleOf(x[1])+'</button>'}).join("")}
function skWire(el){el.querySelectorAll("[data-sks]").forEach(function(b){b.onclick=function(){sec(b.dataset.sks,+b.dataset.ski)}})}
function skipUI(d,i,next,refresh){if(!SKIP||ST[i])return;var art=d.querySelector("article")||d,hd=art.querySelector("header");
 if(ST.skp&&ST.skp[i]){var w=document.createElement("div");w.className="skpb";w.innerHTML='<b>Saltaste esta actividad.</b> Sigue <b>pendiente</b>: resuélvela cuando puedas. El tema no se da por terminado hasta que la completes.';hd?hd.insertAdjacentElement("afterend",w):art.insertBefore(w,art.firstChild);return}
 var ch=d.querySelector(".chk");if(!ch)return;var b=document.createElement("button");b.className="btn ghost";b.type="button";b.textContent="Saltar por ahora";b.title="Pasa a la siguiente actividad. Esta queda pendiente.";
 b.onclick=function(){skip(i);refresh();next()};var res=ch.querySelector(".res");res?ch.insertBefore(b,res):ch.appendChild(b)}
function skipNote(id,last){var el=document.getElementById("skpn");if(!el)return;var l=skl(id);if(!SKIP||!last||!l.length){el.innerHTML="";return}
 el.innerHTML='<div class="skph"><b>Este tema todavía no está terminado</b><p>Saltaste '+(l.length==1?'1 actividad':l.length+' actividades')+'. Puedes seguir con lo demás, pero para terminar el tema tienes que resolver:</p><div class="skpl">'+skBtns(l.map(function(i){return [id,i]}))+'</div></div>';skWire(el)}
function skipHome(){if(!SKIP)return;var l=skAll();if(!l.length)return;var h=MAIN.querySelector(".hero2"),w=document.createElement("section");w.className="skph";
 w.innerHTML='<b>Actividades que saltaste ('+l.length+' pendiente'+(l.length==1?'':'s')+')</b><p>Puedes seguir avanzando, pero tu R.A. no queda terminado hasta que resuelvas todas. Toca una para intentarla de nuevo:</p><div class="skpl">'+skBtns(l)+'</div>';
 h?h.insertAdjacentElement("afterend",w):MAIN.insertBefore(w,MAIN.firstChild);skWire(w)}
document.addEventListener("DOMContentLoaded",function(){if(!SKIP)return;var _h=home;home=function(){_h();skipHome()};if(MAIN.querySelector(".hero2"))skipHome()});
</script>
<style id="aula-saltar-css">
.steps i.skp{background:var(--amb,#F2A900)}
.skpb{border:1px solid var(--amb,#F2A900);border-left-width:5px;background:color-mix(in srgb,var(--amb,#F2A900) 12%,var(--card,#fff));border-radius:10px;padding:10px 12px;margin:0 0 14px;font-size:14.5px;line-height:1.45}
.skph{border:1px solid var(--amb,#F2A900);border-left-width:6px;background:color-mix(in srgb,var(--amb,#F2A900) 10%,var(--card,#fff));border-radius:14px;padding:14px 16px;margin:14px 0;font-size:14.5px}
.skph>b{display:block;font-size:16px;margin-bottom:4px}.skph p{margin:0 0 10px}
.skpl{display:flex;flex-wrap:wrap;gap:8px}.skpl .btn{text-align:left}
.lockc .skpn{font-size:13.5px;color:var(--mut);margin-top:12px}
</style>
'''

# (texto original, texto nuevo) en el motor del material. Cada uno debe aparecer exactamente las veces indicadas.
SUBS = [
    # 1. Un nivel se abre si el anterior está hecho O saltado.
    ('locked=it.prev!==undefined&&!ST[it.prev],',
     'locked=it.prev!==undefined&&!ST[it.prev]&&!skd(it.prev),', 1),
    # 2. En la pantalla de «Nivel bloqueado», opción de saltar la anterior.
    ('''Ir a la actividad anterior →</button></p></article>';d.querySelector("[data-pv]").onclick=function(){var j=items.map(function(x){return x.i}).indexOf(it.prev);go(j)};return}''',
     '''Ir a la actividad anterior →</button>'+(SKIP?' <button class="btn ghost" data-sk="1">Saltarla por ahora</button>':'')+'</p>'+(SKIP?'<p class="skpn">La actividad que saltes queda <b>pendiente</b>: el tema no se da por terminado hasta que la resuelvas.</p>':'')+'</article>';d.querySelector("[data-pv]").onclick=function(){var j=items.map(function(x){return x.i}).indexOf(it.prev);go(j)};var sk=d.querySelector("[data-sk]");if(sk)sk.onclick=function(){skip(it.prev);render(k);paint();side(id)};return}''', 1),
    # 3. Botón «Saltar por ahora» en cada actividad (o aviso si ya la saltó).
    ('''var r=d.querySelector(".res");if(ST[i])r.textContent="✅ Completada";''',
     '''var r=d.querySelector(".res");if(ST[i])r.textContent="✅ Completada";skipUI(d,i,function(){go(k+1<pgs.length?k+1:k)},function(){side(id);paint()});''', 1),
    # 4. Al resolverla deja de estar pendiente.
    ('if(done){ST[i]=1;sv()}', 'if(done){ST[i]=1;if(ST.skp)delete ST.skp[i];sv();var sb=d.querySelector(".skpb");if(sb)sb.remove()}', 1),
    # 5. Barra de pasos: las saltadas en ámbar.
    ('k[j].className=ids[j]!==undefined&&ST[ids[j]]?"ok":(j<=cur?"on":"")',
     'k[j].className=ids[j]!==undefined&&ST[ids[j]]?"ok":(ids[j]!==undefined&&skd(ids[j])?"skp":(j<=cur?"on":""))', 1),
    # 6. Menú lateral y Diagnostica: cuántas saltadas lleva cada tema.
    ("c[0]+' de '+c[1]+' actividades</small>", "c[0]+' de '+c[1]+' actividades'+(skn(id)?' · '+skn(id)+' saltada'+(skn(id)>1?'s':'')+' pendiente'+(skn(id)>1?'s':''):'')+'</small>", 1),
    ("c[0]+' de '+c[1]+' actividades</span>", "c[0]+' de '+c[1]+' actividades'+(skn(id)?' · '+skn(id)+' saltada'+(skn(id)>1?'s':'')+' pendiente'+(skn(id)>1?'s':''):'')+'</span>", 1),
    # 7. Al final del tema, aviso con las que faltan.
    ('''<div id="stage"></div><div class="fnav"><button class="btn ghost" id="pv">''',
     '''<div id="stage"></div><div id="skpn"></div><div class="fnav"><button class="btn ghost" id="pv">''', 1),
    ('if(!ST.pos)ST.pos={};ST.pos[id]=cur;sv();paint();window.scrollTo(0,0)}',
     'if(!ST.pos)ST.pos={};ST.pos[id]=cur;sv();paint();skipNote(id,cur==pgs.length-1);window.scrollTo(0,0)}', 1),
]


def apply(html):
    if 'id="aula-saltar"' in html:
        return html
    for old, new, n in SUBS:
        if html.count(old) != n:
            raise SystemExit(f'No se encontró (x{n}): {old[:70]}…  (hay {html.count(old)})')
        html = html.replace(old, new)
    first = html.find('<script>')
    if first < 0:
        raise SystemExit('Sin <script> del motor')
    return html[:first] + HELPERS + html[first:]


if __name__ == '__main__':
    for name in sys.argv[1:]:
        p = Path(name)
        p.write_text(apply(p.read_text(encoding='utf8')), encoding='utf8')
        print('ok', p.name)
