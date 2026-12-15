---
layout: default
title: Activities
lang: en
permalink: /en/activities/
---

<section class="page-section">

  {% include page-heading.html %}

  {% assign activities = site.data.activities | default: empty %}
  {% if activities and activities.size > 0 %}
  {% for act in activities %}
  <div class="act-block">
    <h2 class="act-title">{{ act.title_en | default: act.title }}<span class="act-date">{{ act.date | date: "%b %Y" }}</span></h2>
    <div class="act-grid{% if act.layout == 'lead' %} act-grid--lead{% endif %}">
      {% for p in act.photos %}
      <figure class="act-item">
        <img src="{{ p.img | relative_url }}" alt="{{ p.caption_en | default: act.title_en | default: act.title }}" loading="lazy" decoding="async">
        {% if p.caption_en %}<figcaption>{{ p.caption_en }}</figcaption>{% endif %}
      </figure>
      {% endfor %}
    </div>
  </div>
  {% endfor %}
  {% else %}
  <p class="act-empty">Activity photos are being organized — stay tuned.</p>
  {% endif %}

</section>

<div id="act-lightbox" class="act-lightbox" hidden>
  <img id="act-lightbox-img" src="" alt="">
  <button id="act-lightbox-close" aria-label="Close">×</button>
</div>
<script>
  var lb = document.getElementById('act-lightbox');
  var lbImg = document.getElementById('act-lightbox-img');
  document.querySelectorAll('.act-item img').forEach(function (img) {
    img.addEventListener('click', function () {
      lbImg.src = img.src;
      lb.hidden = false;
      document.body.style.overflow = 'hidden';
    });
  });
  function closeLb() { lb.hidden = true; document.body.style.overflow = ''; }
  document.getElementById('act-lightbox-close').addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) closeLb(); });
</script>
