/* Vajra course certificate renderer (canvas, 1600 x 1132 - A4 landscape ratio).
   Used by course.html and certificate.html. No external libraries. */
(function () {
  var W = 1600, H = 1132;
  var SIG_SRC = 'course/certificate/signature.png';
  var sigImg = null, sigLoading = null;

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  function longDate(d) {
    d = d || new Date();
    var day = String(d.getDate()).padStart(2, '0');
    return day + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  function makeId(date) {
    var y = (date || new Date()).getFullYear();
    var bytes;
    try {
      bytes = new Uint8Array(3);
      (window.crypto || window.msCrypto).getRandomValues(bytes);
    } catch (e) {
      bytes = [Math.floor(Math.random() * 256), Math.floor(Math.random() * 256), Math.floor(Math.random() *256)];
    }
    var hex = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').toUpperCase();
    return 'VJ-5.2-' + y + '-' + hex;
  }

  function loadSignature() {
    if (sigImg && sigImg.complete && sigImg.naturalWidth) return Promise.resolve(sigImg);
    if (!sigLoading) {
      sigLoading = new Promise(function (resolve) {
        var im = new Image();
        im.onload = function () { sigImg = im; resolve(im); };
        im.onerror = function () { resolve(null); };
        im.src = SIG_SRC;
      });
    }
    return sigLoading;
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTracked(ctx, text, cx, y, spacing, align) {
    var chars = String(text).split('');
    var widths = chars.map(function (ch) { return ctx.measureText(ch).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + spacing * Math.max(0, chars.length - 1);
    var x = align === 'left' ? cx : align === 'right' ? cx - total : cx - total / 2;
    var prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (var i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, y);
      x += widths[i] + spacing;
    }
    ctx.textAlign = prevAlign;
    return total;
  }

  function wrapLines(ctx, text, maxWidth) {
    var words = String(text).split(/\s+/);
    var lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawBolt(ctx, cx, cy, size, fill) {
    // Lightning bolt inside a box roughly size x size.
    ctx.save();
    ctx.translate(cx, cy);
    var s = size / 100;
    ctx.beginPath();
    ctx.moveTo(8 * s, -50 * s);
    ctx.lineTo(-30 * s, 4 * s);
    ctx.lineTo(-4 * s, 4 * s);
    ctx.lineTo(-12 * s, 50 * s);
    ctx.lineTo(30 * s, -8 * s);
    ctx.lineTo(4 * s, -8 * s);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.shadowColor = 'rgba(124,92,255,.7)';
    ctx.shadowBlur = 18 * s;
    ctx.fill();
    ctx.restore();
  }

  function drawFrostedParticles(ctx) {
    var rnd = mulberry32(5107);
    var pts = [];
    for (var i = 0; i < 78; i++) {
      pts.push({ x: rnd() * W, y: rnd() * H, r: 1 + rnd() * 2.3, a: 0.12 + rnd() * 0.28 });
    }
    // Connect nearby dots to create a subtle particle network.
    ctx.save();
    for (var a = 0; a < pts.length; a++) {
      for (var b = a + 1; b < pts.length; b++) {
        var dx = pts[a].x - pts[b].x, dy = pts[a].y - pts[b].y;
        var d2 = dx * dx + dy * dy;
        if (d2 < 170 * 170) {
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.strokeStyle = 'rgba(143,176,255,' + (0.085 * (1 - Math.sqrt(d2) / 170)).toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    for (var j = 0; j < pts.length; j++) {
      ctx.beginPath();
      ctx.arc(pts[j].x, pts[j].y, pts[j].r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(243,210,122,' + (pts[j].a * 0.75).toFixed(3) + ')';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOrnaments(ctx) {
    var gold = ctx.createLinearGradient(40, 40, W - 40, H - 40);
    gold.addColorStop(0, '#f9e8b4');
    gold.addColorStop(0.28, '#d8ae58');
    gold.addColorStop(0.55, '#f5d98f');
    gold.addColorStop(0.8, '#c8993f');
    gold.addColorStop(1, '#f5dc9c');

    // Outer frame
    ctx.save();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(243,210,122,.35)';
    ctx.shadowBlur = 16;
    roundRect(ctx, 34, 34, W - 68, H - 68, 22);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(243,210,122,.42)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, 50, 50, W - 100, H - 100, 15);
    ctx.stroke();
    ctx.restore();

    // Thin inner hairline
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.09)';
    ctx.lineWidth = 1;
    roundRect(ctx, 64, 64, W - 128, H - 128, 10);
    ctx.stroke();
    ctx.restore();

    // Corner ornaments (diamond + two arms)
    function corner(cx, cy, sx, sy) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = gold;
      ctx.fillStyle = gold;
      ctx.lineWidth = 2;
      // diamond
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(13, 0); ctx.lineTo(0, 13); ctx.lineTo(-13, 0); ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // arms
      ctx.beginPath();
      ctx.moveTo(20 * sx, 0); ctx.lineTo(86 * sx, 0); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 20 * sy); ctx.lineTo(0, 86 * sy); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14 * sx, 14 * sy); ctx.lineTo(48 * sx, 48 * sy); ctx.stroke();
      // small dots
      [28, 54].forEach(function (v) {
        ctx.beginPath(); ctx.arc(v * sx, 0, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, v * sy, 2.6, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    corner(64, 64, 1, 1);
    corner(W - 64, 64, -1, 1);
    corner(64, H - 64, 1, -1);
    corner(W - 64, H - 64, -1, -1);
  }

  function drawSeal(ctx, cx, cy) {
    var gold = ctx.createLinearGradient(cx - 80, cy - 80, cx + 80, cy + 80);
    gold.addColorStop(0, '#f9e8b4'); gold.addColorStop(.5, '#d4a44a'); gold.addColorStop(1, '#f5d98f');

    ctx.save();
    ctx.translate(cx, cy);
    // glow
    var gl = ctx.createRadialGradient(0, 0, 10, 0, 0, 110);
    gl.addColorStop(0, 'rgba(243,210,122,.20)'); gl.addColorStop(1, 'rgba(243,210,122,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 110, 0, Math.PI * 2); ctx.fill();

    // outer serrated ring (teeth)
    ctx.fillStyle = gold;
    for (var i = 0; i < 44; i++) {
      var ang = (i / 44) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(76, -5); ctx.lineTo(88, 0); ctx.lineTo(76, 5); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath(); ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,18,42,.95)'; ctx.fill();
    ctx.strokeStyle = gold; ctx.lineWidth = 3.5; ctx.stroke();

    ctx.beginPath(); ctx.arc(0, 0, 67, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(243,210,122,.65)'; ctx.lineWidth = 1.4; ctx.stroke();

    // dotted ring
    for (var k = 0; k < 30; k++) {
      var a2 = (k / 30) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a2) * 58, Math.sin(a2) * 58, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(243,210,122,.8)'; ctx.fill();
    }

    ctx.beginPath(); ctx.arc(0, 0, 49, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(124,92,255,.15)'; ctx.fill();

    drawBolt(ctx, 0, -9, 46, gold);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8e8bc';
    ctx.font = '700 15px Georgia, "Times New Roman", serif';
    ctx.fillText('VAJRA', 0, 30);
    ctx.font = '600 8.5px Segoe UI, Arial, sans-serif';
    ctx.fillStyle = 'rgba(243,210,122,.88)';
    ctx.fillText('C E R T I F I E D', 0, 43);
    ctx.restore();
  }

  function paint(ctx, opts, sig) {
    var name = String(opts && opts.name || '').trim() || 'Your Name Here';
    var date = opts && opts.date ? new Date(opts.date) : new Date();
    if (isNaN(date.getTime())) date = new Date();
    var id = String(opts && opts.id || '').trim() || makeId(date);

    // Background
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#050a18');
    bg.addColorStop(0.48, '#0b1736');
    bg.addColorStop(1, '#060d20');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft glows
    var g1 = ctx.createRadialGradient(W / 2, 300, 40, W / 2, 360, 720);
    g1.addColorStop(0, 'rgba(124,92,255,.22)'); g1.addColorStop(0.55, 'rgba(80,110,255,.07)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);

    var g2 = ctx.createRadialGradient(1380, 930, 20, 1380, 930, 420);
    g2.addColorStop(0, 'rgba(243,210,122,.13)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

    var g3 = ctx.createRadialGradient(180, 930, 20, 180, 930, 400);
    g3.addColorStop(0, 'rgba(34,211,238,.08)'); g3.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g3; ctx.fillRect(0, 0, W, H);

    drawFrostedParticles(ctx);
    drawOrnaments(ctx);

    // Top emblem
    ctx.save();
    ctx.translate(W / 2, 122);
    var ring = ctx.createLinearGradient(-44, -44, 44, 44);
    ring.addColorStop(0, '#f9e8b4'); ring.addColorStop(.5, '#d4a44a'); ring.addColorStop(1, '#f5dc9c');
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7,13,30,.92)'; ctx.fill();
    ctx.strokeStyle = ring; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(243,210,122,.35)'; ctx.lineWidth = 1; ctx.stroke();
    drawBolt(ctx, 0, 0, 42, ring);
    // side lines and diamonds
    ctx.strokeStyle = 'rgba(243,210,122,.55)'; ctx.lineWidth = 1.3;
    [-1, 1].forEach(function (dir) {
      ctx.beginPath(); ctx.moveTo(dir * 78, 0); ctx.lineTo(dir * 190, 0); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * 64, 0); ctx.lineTo(dir * 70, -5); ctx.lineTo(dir * 76, 0); ctx.lineTo(dir * 70, 5); ctx.closePath();
      ctx.fillStyle = 'rgba(243,210,122,.85)'; ctx.fill();
    });
    ctx.restore();

    // Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3d27a';
    ctx.font = '700 26px Georgia, "Times New Roman", serif';
    drawTracked(ctx, 'VAJRA', W / 2, 205, 15);
    ctx.fillStyle = '#eadcbc';
    ctx.font = '600 19px Georgia, "Times New Roman", serif';
    drawTracked(ctx, 'OFFICIAL CERTIFICATE OF COMPLETION', W / 2, 240, 5.2);

    // small divider
    ctx.save();
    ctx.strokeStyle = 'rgba(243,210,122,.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 210, 263); ctx.lineTo(W / 2 - 14, 263); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2 + 14, 263); ctx.lineTo(W / 2 + 210, 263); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W / 2, 257); ctx.lineTo(W / 2 + 7, 263); ctx.lineTo(W / 2, 269); ctx.lineTo(W / 2 - 7, 263); ctx.closePath();
    ctx.fillStyle = '#f3d27a'; ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c4d0e8';
    ctx.font = 'italic 25px Georgia, "Times New Roman", serif';
    ctx.fillText('This is to certify that', W / 2, 326);

    // Name (auto-fit)
    var nameSize = 88;
    ctx.font = '700 ' + nameSize + 'px Georgia, "Times New Roman", serif';
    while (ctx.measureText(name).width > 1160 && nameSize > 42) {
      nameSize -= 4;
      ctx.font = '700 ' + nameSize + 'px Georgia, "Times New Roman", serif';
    }
    var nameGrad = ctx.createLinearGradient(W / 2 - 400, 0, W / 2 + 400, 0);
    nameGrad.addColorStop(0, '#fff7e2'); nameGrad.addColorStop(0.5, '#f6d98f'); nameGrad.addColorStop(1, '#fff7e2');
    ctx.save();
    ctx.shadowColor = 'rgba(246,217,143,.35)'; ctx.shadowBlur = 26;
    ctx.fillStyle = nameGrad;
    ctx.fillText(name, W / 2, 428);
    ctx.restore();

    // Name underline
    var nw = Math.max(360, Math.min(980, ctx.measureText(name).width + 90));
    ctx.save();
    var ul = ctx.createLinearGradient(W / 2 - nw / 2, 0, W / 2 + nw / 2, 0);
    ul.addColorStop(0, 'rgba(243,210,122,0)'); ul.addColorStop(.5, 'rgba(243,210,122,.8)'); ul.addColorStop(1, 'rgba(243,210,122,0)');
    ctx.strokeStyle = ul; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(W / 2 - nw / 2, 456); ctx.lineTo(W / 2 + nw / 2, 456); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#b8c5de';
    ctx.font = 'italic 23px Georgia, "Times New Roman", serif';
    ctx.fillText('has successfully completed the', W / 2, 512);

    // Course title
    var title = 'Vajra 5.2 \u201CCyber Badshah\u201D \u2014 Complete Programming Course';
    var titleSize = 42;
    ctx.font = '700 ' + titleSize + 'px Georgia, "Times New Roman", serif';
    while (ctx.measureText(title).width > 1240 && titleSize > 28) {
      titleSize -= 2;
      ctx.font = '700 ' + titleSize + 'px Georgia, "Times New Roman", serif';
    }
    ctx.fillStyle = '#f7f9ff';
    ctx.fillText(title, W / 2, 574);

    ctx.fillStyle = '#f0d18a';
    ctx.font = '600 19.5px Segoe UI, Arial, sans-serif';
    drawTracked(ctx, '12 MODULES  \u00B7  73 LESSONS  \u00B7  12 PROJECTS  \u00B7  12 MODULE TESTS PASSED', W / 2, 618, 1.4);

    // Description paragraph (two lines)
    ctx.fillStyle = '#93a5c6';
    ctx.font = '17.5px Segoe UI, Arial, sans-serif';
    var lines = wrapLines(ctx,
      'Programming fundamentals, functions, collections, object-oriented design, testing, data tables and charts, 2D, cartoon and 3D animation, full-stack web development, and authorized security labs.',
      1140);
    for (var li = 0; li < lines.length; li++) {
      ctx.fillText(lines[li], W / 2, 662 + li * 27);
    }

    // Subtle separator above footer
    ctx.save();
    var sep = ctx.createLinearGradient(210, 0, W - 210, 0);
    sep.addColorStop(0, 'rgba(243,210,122,0)'); sep.addColorStop(.5, 'rgba(243,210,122,.32)'); sep.addColorStop(1, 'rgba(243,210,122,0)');
    ctx.strokeStyle = sep; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(210, 742); ctx.lineTo(W - 210, 742); ctx.stroke();
    ctx.restore();

    // Left: date + certificate id
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa2c4';
    ctx.font = '600 12.5px Segoe UI, Arial, sans-serif';
    drawTracked(ctx, 'DATE ISSUED', 292, 900, 2.4);
    ctx.fillStyle = '#f2f6ff';
    ctx.font = '600 24px Georgia, "Times New Roman", serif';
    ctx.fillText(longDate(date), 292, 934);

    ctx.fillStyle = '#8fa2c4';
    ctx.font = '600 12.5px Segoe UI, Arial, sans-serif';
    drawTracked(ctx, 'CERTIFICATE ID', 292, 986, 2.4);
    ctx.fillStyle = '#f0d18a';
    ctx.font = '600 20px Consolas, "Courier New", monospace';
    ctx.fillText(id, 292, 1018);

    // Center: signature
    if (sig) {
      var sw = 320, sh = sw * (sig.naturalHeight / sig.naturalWidth || 230 / 680);
      ctx.drawImage(sig, W / 2 - sw / 2, 818, sw, sh);
      ctx.fillStyle = '#8fa2c4';
      ctx.font = '600 12.5px Segoe UI, Arial, sans-serif';
      drawTracked(ctx, 'FOUNDER\u2019S SIGNATURE', W / 2, 932, 2.2);
    } else {
      ctx.fillStyle = '#f3d27a';
      ctx.font = 'italic 48px Georgia, "Times New Roman", serif';
      ctx.fillText('Purav Raj', W / 2, 900);
    }
    ctx.save();
    var ln = ctx.createLinearGradient(W / 2 - 190, 0, W / 2 + 190, 0);
    ln.addColorStop(0, 'rgba(243,210,122,0)'); ln.addColorStop(.5, 'rgba(243,210,122,.75)'); ln.addColorStop(1, 'rgba(243,210,122,0)');
    ctx.strokeStyle = ln; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(W / 2 - 190, 952); ctx.lineTo(W / 2 + 190, 952); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px Georgia, "Times New Roman", serif';
    ctx.fillText('Purav Raj', W / 2, 988);
    ctx.fillStyle = '#f0d18a';
    ctx.font = '600 14.5px Segoe UI, Arial, sans-serif';
    drawTracked(ctx, 'FOUNDER, VAJRA', W / 2, 1015, 2.6);

    // Right: official seal
    drawSeal(ctx, 1308, 912);
    ctx.fillStyle = '#8fa2c4';
    ctx.font = '600 12px Segoe UI, Arial, sans-serif';
    drawTracked(ctx, 'OFFICIAL SEAL', 1308, 1024, 2.4);

    // Bottom tagline
    ctx.fillStyle = '#7f93b8';
    ctx.font = 'italic 15px Georgia, "Times New Roman", serif';
    ctx.fillText('Vajra 5.2 \u201CCyber Badshah\u201D \u00B7 free programming course \u00B7 ramdularpandit516-sudo.github.io/vajra', W / 2, 1052);
  }

  function draw(canvas, opts) {
    opts = opts || {};
    return loadSignature().then(function (sig) {
      canvas.width = W;
      canvas.height = H;
      var ctx = canvas.getContext('2d');
      paint(ctx, opts, sig);
      return canvas;
    });
  }

  function download(canvas, filename) {
    try {
      var link = document.createElement('a');
      link.download = filename || 'vajra-certificate.png';
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      return true;
    } catch (e) {
      return false;
    }
  }

  function print(canvas, name) {
    var data = canvas.toDataURL('image/png');
    var win = window.open('', '_blank');
    if (!win) return false;
    var safe = String(name || 'Student').replace(/[<>&]/g, '');
    win.document.write(
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Vajra Certificate - ' + safe + '</title>' +
      '<style>@page{size:A4 landscape;margin:0}html,body{margin:0;padding:0;background:#fff}' +
      'img{display:block;width:100%;height:auto}</style></head><body><img src="' + data + '" alt="Vajra Certificate">' +
      '<script>window.onload=function(){setTimeout(function(){window.focus();window.print();},250);};<\/script></body></html>'
    );
    win.document.close();
    return true;
  }

  // Warm the signature image as soon as the script loads so the live preview is instant.
  try { loadSignature(); } catch (e) {}

  window.VajraCert = {
    WIDTH: W,
    HEIGHT: H,
    draw: draw,
    download: download,
    print: print,
    longDate: longDate,
    makeId: makeId,
    sampleOpts: function () {
      return {
        name: 'Your Name Here',
        date: new Date(2027, 0, 1),
        id: 'VJ-5.2-2027-A1F9C4'
      };
    }
  };
})();
