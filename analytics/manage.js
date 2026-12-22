/* طلبات حذف الحسابات + محتوى الموقع. بيعتمد على dashboard.js (freshToken و escapeHtml). */
async function rest(path, opts){
  opts = opts || {};
  var token = await freshToken();
  var headers = { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  if(opts.prefer) headers.Prefer = opts.prefer;
  var res = await fetch(SUPABASE_URL + '/rest/v1/' + path, { method: opts.method || 'GET', headers: headers, body: opts.body && JSON.stringify(opts.body) });
  if(!res.ok) throw new Error('http ' + res.status);
  var text = await res.text();
  return text ? JSON.parse(text) : null;
}

var STATUS = { new: 'جديد', reviewing: 'قيد المراجعة', done: 'مكتمل', rejected: 'مرفوض' };
var SETUP_MSG = 'مقدرناش نجيب البيانات. اتأكد إنك شغّلت supabase-setup-settings.sql';

async function loadDeletions(){
  var list = document.getElementById('delList'), filter = document.getElementById('delFilter').value;
  try{
    var news = await rest('deletion_requests?select=id&status=eq.new');
    var badge = document.getElementById('delBadge');
    badge.textContent = news.length;
    badge.style.display = news.length ? 'inline-block' : 'none';
    var rows = await rest('deletion_requests?select=*&order=created_at.desc&limit=500' + (filter ? '&status=eq.' + filter : ''));
    list.innerHTML = rows.length ? rows.map(function(r){
      var mail = 'mailto:' + encodeURIComponent(r.email).replace('%40', '@') +
        '?subject=' + encodeURIComponent('تأكيد طلب حذف حسابك في طالب علم') +
        '&body=' + encodeURIComponent('وصلنا طلب لحذف حسابك المسجّل بالإيميل ده. لو الطلب منك، رد على الرسالة بكلمة "أؤكد". الحذف دائم. ولو مش منك تجاهل الرسالة.');
      return '<div class="del-row" data-id="' + r.id + '">' +
        '<b dir="ltr">' + escapeHtml(r.email) + '</b>' +
        '<small>' + new Date(r.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' }) + '</small>' +
        (r.reason ? '<p>' + escapeHtml(r.reason) + '</p>' : '') +
        '<select aria-label="الحالة">' + Object.keys(STATUS).map(function(k){ return '<option value="' + k + '"' + (k === r.status ? ' selected' : '') + '>' + STATUS[k] + '</option>'; }).join('') + '</select>' +
        '<textarea rows="2" maxlength="2000" placeholder="ملاحظات إدارية">' + escapeHtml(r.note || '') + '</textarea>' +
        '<button type="button" class="mini-btn approve del-save">حفظ</button> <a class="mini-btn" href="' + mail + '">رسالة تأكيد</a></div>';
    }).join('') : '<p class="empty-state">مفيش طلبات</p>';
  }catch(e){ list.innerHTML = '<p class="empty-state">' + SETUP_MSG + '</p>'; }
}

document.getElementById('delFilter').addEventListener('change', loadDeletions);
document.getElementById('delList').addEventListener('click', async function(e){
  var btn = e.target.closest('.del-save');
  if(!btn) return;
  var row = btn.closest('.del-row');
  btn.disabled = true;
  try{
    await rest('deletion_requests?id=eq.' + row.dataset.id, { method: 'PATCH', body: { status: row.querySelector('select').value, note: row.querySelector('textarea').value.trim() || null } });
    loadDeletions();
  }catch(err){ btn.disabled = false; alert('الحفظ فشل. لو بترجّع طلب قديم لحالة مفتوحة، ممكن يكون فيه طلب مفتوح لنفس الإيميل.'); }
});

var form = document.getElementById('contentForm'), saveBtn = document.getElementById('saveBtn');
var defaults = {}, stored = {};

/* القيم الحالية في ملفات الموقع، عشان الخانات ماتبقاش فاضية */
async function readDefaults(){
  var page = new DOMParser().parseFromString(await (await fetch('../index.html', { cache: 'no-store' })).text(), 'text/html');
  var config = await (await fetch('../assets/js/config.js', { cache: 'no-store' })).text();
  var d = { apk_url: (config.match(/APK_URL = "([^"]+)"/) || [])[1] || '' };
  ['version', 'about', 'dev_quote', 'vodafone'].forEach(function(k){ var el = page.querySelector('[data-s="' + k + '"]'); d[k] = el ? el.textContent.trim() : ''; });
  ['whatsapp', 'channel_url', 'facebook_url', 'email'].forEach(function(k){
    var el = page.querySelector('[data-s-link="' + k + '"]');
    d[k] = el ? el.getAttribute('href').replace('https://wa.me/', '').replace('mailto:', '') : '';
  });
  d.updates = APP_UPDATES.map(function(u){
    var items = function(a){ return a.map(function(t){ return '- ' + t; }).join('\n'); };
    return '# ' + u.version + ' | ' + u.date + '\n' + (u.groups ? u.groups.map(function(g){ return '## ' + g.title + '\n' + items(g.items); }).join('\n') : items(u.items));
  }).join('\n\n');
  return d;
}

async function loadContent(){
  var status = document.getElementById('saveStatus');
  saveBtn.disabled = true;
  try{
    defaults = await readDefaults();
    stored = {};
    (await rest('site_settings?select=key,value')).forEach(function(r){ stored[r.key] = r.value; });
    Object.keys(defaults).forEach(function(k){ form.elements[k].value = k in stored ? stored[k] : defaults[k]; });
    saveBtn.disabled = false;
  }catch(e){ status.textContent = SETUP_MSG; }
}

form.addEventListener('submit', async function(e){
  e.preventDefault();
  var status = document.getElementById('saveStatus'), upsert = [], remove = [];
  Object.keys(defaults).forEach(function(k){
    var v = form.elements[k].value.replace(/\r/g, '').trim();
    if(!v){ if(k in stored) remove.push(k); }
    else if(v !== (k in stored ? stored[k] : defaults[k])) upsert.push({ key: k, value: v });
  });
  var bad = upsert.find(function(r){ return /_url$/.test(r.key) && r.value.indexOf('https://') !== 0; });
  if(bad){ status.textContent = 'اللينكات لازم تبدأ بـ https://'; return; }
  saveBtn.disabled = true;
  try{
    if(upsert.length) await rest('site_settings', { method: 'POST', prefer: 'resolution=merge-duplicates', body: upsert });
    if(remove.length) await rest('site_settings?key=in.(' + remove.join(',') + ')', { method: 'DELETE' });
    await loadContent();
    status.textContent = 'اتحفظ';
  }catch(err){ status.textContent = 'الحفظ فشل، جرّب تاني'; saveBtn.disabled = false; }
});

window.loadManage = function(){ loadDeletions(); loadContent(); };
if(getSession()) showDash();
