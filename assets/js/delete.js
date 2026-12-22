/* صفحة طلب حذف الحساب */
(function(){
  var form = document.getElementById('delForm'), status = document.getElementById('status'), btn = document.getElementById('submitBtn');
  function fail(m){ status.textContent = m; status.className = 'status err'; btn.disabled = false; btn.textContent = 'إرسال الطلب'; }
  form.addEventListener('submit', function(e){
    e.preventDefault();
    status.className = 'status';
    btn.disabled = true; btn.textContent = 'بيترسل...';
    Api.post('delete-request', { email: document.getElementById('dEmail').value.trim(), reason: document.getElementById('dReason').value.trim(), website: form.website.value })
      .then(function(res){
        if(!res.ok) throw Api.httpError(res);
        document.getElementById('formCard').style.display = 'none';
        document.getElementById('thanks').style.display = 'block';
      }).catch(function(err){
        console.warn('[delete]', err.status || err);
        if(err.status === 400) return fail('راجع الإيميل وجرّب تاني.');
        if(err.status === 429) return fail('وصلتنا طلبات كتير. جرّب بعد ساعة.');
        fail('الطلب موصلش. جرّب بعد شوية، أو كلّمنا من روابط التواصل في الموقع.');
      });
  });
})();
