(function(){
  renderUpdates();
  Reviews.init();

  /* تسجيل زيارة الصفحة */
  Analytics.track('page_view');

  /* download modal — شاشة تحذير بسيطة، وبعدها دعوة لمتابعة قناة الواتساب */
  var modal = document.getElementById('dl-modal');
  var waModal = document.getElementById('wa-modal');
  var goBtn = document.getElementById('dl-modal-go');
  goBtn.href = APK_URL;
  var waLink = waModal.querySelector('a[href*="whatsapp.com/channel"]');

  function openModal(m){
    m.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(m){
    m.classList.remove('show');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-download]').forEach(function(btn){
    btn.addEventListener('click', function(e){
      e.preventDefault();
      Analytics.track('reached_download'); /* وصل لمرحلة التحميل */
      openModal(modal);
    });
  });
  goBtn.addEventListener('click', function(){
    Analytics.track('download_clicked'); /* حمّل فعلاً */
    /* بعد ما التحميل يبدأ (المتصفح بيتولاه بنفسه)، نقفل مودال التحذير
       ونفتح دعوة متابعة قناة الواتساب */
    closeModal(modal);
    setTimeout(function(){ openModal(waModal); }, 700);
  });
  if(waLink){
    waLink.addEventListener('click', function(){
      Analytics.track('whatsapp_followed');
    });
  }
  document.querySelectorAll('#dl-modal [data-modal-close], #wa-modal [data-modal-close]').forEach(function(el){
    el.addEventListener('click', function(e){
      var isNoticeLink = el.tagName === 'A' && el.getAttribute('href') === '#install-notice';
      if(!isNoticeLink) e.preventDefault();
      closeModal(el.closest('#dl-modal, #wa-modal'));
    });
  });
  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    if(modal.classList.contains('show')) closeModal(modal);
    if(waModal.classList.contains('show')) closeModal(waModal);
  });

  /* copy to clipboard */
  document.querySelectorAll('.copy-btn').forEach(function(btn){
    btn.addEventListener('click', function(){
      var val = btn.dataset.copy;
      var done = function(){
        var original = btn.innerHTML;
        btn.classList.add('copied');
        btn.innerHTML = 'تم النسخ ✓';
        setTimeout(function(){ btn.innerHTML = original; btn.classList.remove('copied'); }, 1800);
      };
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(val).then(done).catch(function(){
          var ta=document.createElement('textarea'); ta.value=val; document.body.appendChild(ta);
          ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done();
        });
      } else {
        var ta=document.createElement('textarea'); ta.value=val; document.body.appendChild(ta);
        ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done();
      }
    });
  });
})();
