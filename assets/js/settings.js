/* القيم اللي بتتعدّل من لوحة التحكم. اللي مكتوب في HTML هو الاحتياطي لو القاعدة مردتش. */
(function(){
  fetch(SUPABASE_URL + '/rest/v1/site_settings?select=key,value', { headers: { apikey: SUPABASE_ANON_KEY } })
    .then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
    .then(function(rows){
      var s = {};
      rows.forEach(function(r){ s[r.key] = r.value; });
      function each(sel, fn){ document.querySelectorAll(sel).forEach(fn); }
      each('[data-s]', function(el){ var v = s[el.dataset.s]; if(v) el.textContent = v; });
      each('[data-s-copy]', function(el){ var v = s[el.dataset.sCopy]; if(v) el.dataset.copy = v; });
      each('[data-s-link]', function(el){
        var k = el.dataset.sLink, v = s[k];
        if(!v) return;
        if(k === 'whatsapp') el.href = 'https://wa.me/' + v.replace(/\D/g, '');
        else if(k === 'email') el.href = 'mailto:' + v;
        else if(/^https:\/\//.test(v)) el.href = v;
      });
      if(/^https:\/\//.test(s.apk_url || '')) document.getElementById('dl-modal-go').href = s.apk_url;
      if(s.updates){
        var list = parseUpdates(s.updates);
        if(list.length){ APP_UPDATES.splice.apply(APP_UPDATES, [0, APP_UPDATES.length].concat(list)); renderUpdates(); }
      }
    }).catch(function(e){ console.warn('[settings]', e); });

  /* "# الإصدار | التاريخ" ثم "## عنوان" (اختياري) ثم "- بند" */
  function parseUpdates(text){
    function esc(t){ return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    var out = [], u = null, g = null;
    text.split('\n').forEach(function(line){
      line = line.trim();
      if(line.indexOf('## ') === 0 && u){ g = { title: esc(line.slice(3)), items: [] }; (u.groups = u.groups || []).push(g); }
      else if(line.indexOf('# ') === 0){
        var p = line.slice(2).split('|');
        u = { version: esc(p[0].trim()), date: esc((p[1] || '').trim()), latest: !out.length, items: [] };
        g = null; out.push(u);
      } else if(line.indexOf('- ') === 0 && u){ (g ? g.items : u.items).push(esc(line.slice(2))); }
    });
    return out;
  }
})();
