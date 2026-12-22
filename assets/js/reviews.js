/* =====================================================================
   نظام التقييمات — عرض التقييمات المنشورة + استقبال تقييم جديد.
   ===================================================================== */
var Reviews = (function(){
  var configured = SUPABASE_URL.indexOf('ضع_') !== 0 && SUPABASE_ANON_KEY.indexOf('ضع_') !== 0;
  var selectedStars = 0;

  function starsSvg(count){
    var html = '';
    for(var i = 1; i <= 5; i++){
      html += '<svg viewBox="0 0 24 24" class="icon' + (i > count ? ' empty' : '') + '" style="fill:currentColor"><use href="#i-star"/></svg>';
    }
    return html;
  }

  function timeAgo(iso){
    var diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if(diff < 3600) return 'من شوية';
    if(diff < 86400) return 'من ' + Math.floor(diff/3600) + ' ساعة';
    if(diff < 2592000) return 'من ' + Math.floor(diff/86400) + ' يوم';
    return new Date(iso).toLocaleDateString('ar-EG', { day:'numeric', month:'short' });
  }

  function escapeHtml(s){
    return (s || '').replace(/[&<>"']/g, function(c){
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
    });
  }

  var PREVIEW = 6, PAGE = 20;
  var filter = 0, offset = 0, request = 0;

  function cardHtml(r){
    var safeName = escapeHtml(r.name || 'طالب');
    var safeComment = r.comment ? escapeHtml(r.comment) : '';
    return '<div class="review-card">' +
      '<div class="stars">' + starsSvg(r.rating) + '</div>' +
      (safeComment ? '<p>' + safeComment + '</p>' : '') +
      '<div class="who">' +
        '<span class="av"><svg viewBox="0 0 24 24" class="icon"><use href="#i-user"/></svg></span>' +
        '<div><b>' + safeName + '</b><small>' + timeAgo(r.created_at) + '</small></div>' +
        (r.verified ? '<span class="verified-badge" title="ضغط على تحميل التطبيق قبل ما يقيّم"><svg viewBox="0 0 24 24" class="icon"><use href="#i-check-seal"/></svg></span>' : '') +
      '</div>' +
    '</div>';
  }

  function query(params){
    return fetch(SUPABASE_URL + '/rest/v1/site_reviews?approved=eq.true&' + params, {
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY }
    }).then(function(res){
      if(!res.ok) throw new Error('http ' + res.status);
      return res.json();
    });
  }

  function page(stars, from, size){
    return query('select=id,name,rating,comment,created_at,verified&order=created_at.desc,id.desc' +
      (stars ? '&rating=eq.' + stars : '') + '&limit=' + size + '&offset=' + from);
  }

  /* العدد والمتوسط من كل التقييمات: بنجيب النجوم بس على دفعات لحد ما ترجع دفعة فاضية */
  function allRatings(from, acc){
    return query('select=rating&order=id.asc&limit=1000&offset=' + from).then(function(rows){
      if(!rows.length) return acc;
      return allRatings(from + rows.length, acc.concat(rows));
    });
  }

  function renderSummary(reviews){
    var box = document.getElementById('reviewsSummary');
    if(!reviews.length || !box) return;
    var avg = reviews.reduce(function(s,r){ return s + r.rating; }, 0) / reviews.length;
    var total = reviews.length.toLocaleString('ar-EG') + ' تقييم';
    document.getElementById('reviewsScore').textContent = avg.toFixed(1);
    document.getElementById('reviewsStars').innerHTML = starsSvg(Math.round(avg));
    document.getElementById('reviewsCount').textContent = total;
    var counts = [0, 0, 0, 0, 0];
    reviews.forEach(function(r){ counts[r.rating - 1]++; });
    document.getElementById('ratingBars').innerHTML = [5, 4, 3, 2, 1].map(function(n){
      var pct = Math.round(counts[n - 1] / reviews.length * 100);
      return '<div class="bar-row"><span>' + n + '</span><div class="bar"><i style="width:' + pct + '%"></i></div></div>';
    }).join('');
    document.getElementById('hdrScore').textContent = avg.toFixed(1) + ' ★';
    document.getElementById('hdrCount').textContent = total;
    var all = document.getElementById('allReviewsBtn');
    all.textContent = 'كل التقييمات (' + reviews.length.toLocaleString('ar-EG') + ')';
    all.hidden = false;
    box.style.display = 'flex';
  }

  function showEmpty(text){
    var empty = document.getElementById('reviewsEmpty');
    empty.textContent = text;
    empty.hidden = false;
  }

  function loadReviews(){
    if(!configured) return;
    page(0, 0, PREVIEW).then(function(rows){
      if(!rows.length) return showEmpty('لسه مفيش تقييمات. كن أول واحد يشارك رأيه!');
      document.getElementById('reviewsTrack').innerHTML = rows.map(cardHtml).join('');
    }).catch(function(){ showEmpty('مقدرناش نحمّل التقييمات دلوقتي. حدّث الصفحة بعد شوية.'); });
    allRatings(0, []).then(renderSummary).catch(function(){});
  }

  function loadPage(reset){
    var list = document.getElementById('allReviewsList');
    var status = document.getElementById('allReviewsStatus');
    var more = document.getElementById('moreReviewsBtn');
    if(reset){ offset = 0; list.innerHTML = ''; }
    var mine = ++request; /* لو الفلتر اتغيّر قبل الرد، الرد القديم بيتهمل */
    status.textContent = 'بيتحمّل...';
    more.hidden = true;
    page(filter, offset, PAGE).then(function(rows){
      if(mine !== request) return;
      offset += rows.length;
      list.insertAdjacentHTML('beforeend', rows.map(cardHtml).join(''));
      status.textContent = offset ? '' : 'مفيش تقييمات بالعدد ده من النجوم.';
      more.hidden = rows.length < PAGE;
    }).catch(function(){
      if(mine !== request) return;
      status.textContent = 'مقدرناش نحمّل التقييمات. جرّب تاني.';
      more.hidden = false;
    });
  }

  function setupSheets(){
    var all = document.getElementById('allReviews');
    var write = document.getElementById('writeReview');
    if(!all || !write) return;
    function open(d){ d.showModal(); document.body.style.overflow = 'hidden'; }
    [all, write].forEach(function(d){
      d.addEventListener('click', function(e){
        if(e.target === d || e.target.closest('[data-sheet-close]')) d.close();
      });
      d.addEventListener('close', function(){ document.body.style.overflow = ''; });
    });
    document.getElementById('writeReviewBtn').addEventListener('click', function(){ open(write); });
    document.getElementById('allReviewsBtn').addEventListener('click', function(){ open(all); loadPage(true); });
    document.getElementById('moreReviewsBtn').addEventListener('click', function(){ loadPage(false); });
    var chips = document.querySelectorAll('#reviewFilters button');
    chips.forEach(function(chip){
      chip.addEventListener('click', function(){
        filter = parseInt(chip.dataset.filter, 10);
        chips.forEach(function(c){ c.setAttribute('aria-pressed', c === chip); });
        loadPage(true);
      });
    });
  }

  function setupForm(){
    var picker = document.getElementById('starPicker');
    var form = document.getElementById('reviewForm');
    if(!picker || !form) return;

    picker.querySelectorAll('button').forEach(function(btn){
      btn.addEventListener('click', function(){
        selectedStars = parseInt(btn.dataset.star, 10);
        picker.querySelectorAll('button').forEach(function(b){
          b.classList.toggle('active', parseInt(b.dataset.star, 10) <= selectedStars);
        });
      });
    });

    form.addEventListener('submit', function(e){
      e.preventDefault();
      var status = document.getElementById('reviewStatus');
      var submitBtn = document.getElementById('reviewSubmitBtn');
      var submitText = document.getElementById('reviewSubmitText');
      status.className = 'review-form-status';

      var honeypot = form.querySelector('[name=website]').value;
      var name = document.getElementById('reviewName').value.trim();
      var comment = document.getElementById('reviewComment').value.trim();

      if(honeypot) return; /* بوت على الأغلب — نتجاهل بصمت */
      if(!selectedStars){
        status.textContent = 'اختار تقييم بالنجوم الأول';
        status.className = 'review-form-status err';
        return;
      }
      if(!name){
        status.textContent = 'اكتب اسمك الأول';
        status.className = 'review-form-status err';
        return;
      }
      if(!configured){
        status.textContent = 'التقييمات مش شغالة دلوقتي، جرّب تاني بعدين';
        status.className = 'review-form-status err';
        return;
      }

      submitBtn.disabled = true;
      submitText.textContent = 'بيترسل...';

      Api.post('review', { name: name, rating: selectedStars, comment: comment || null, visitor_id: getVisitorId(), proof: Api.getProof(), website: honeypot }).then(function(res){
        if(!res.ok) throw Api.httpError(res);
        status.textContent = 'شكرًا! تقييمك هيظهر بعد مراجعة بسيطة.';
        status.className = 'review-form-status ok';
        form.reset();
        selectedStars = 0;
        picker.querySelectorAll('button').forEach(function(b){ b.classList.remove('active'); });
      }).catch(function(err){
        status.textContent = Api.explain(err);
        status.className = 'review-form-status err';
      }).finally(function(){
        submitBtn.disabled = false;
        submitText.textContent = 'إرسال التقييم';
      });
    });
  }

  return { init: function(){ setupSheets(); setupForm(); loadReviews(); } };
})();
