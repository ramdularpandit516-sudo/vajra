/* Vajra certificate flow: reads course test progress, mounts the claim UI,
   renders the live certificate preview, and handles PNG download / print-to-PDF.
   Shared by course.html and certificate.html. */
(function () {
  var PROG_KEY = 'vajraCourseProgress_v2';
  var CERT_KEY = 'vajraCert_v1';
  var MODULES = [
    { id: 'm0', name: 'Getting Started' },
    { id: 'm1', name: 'Variables, Values & Strings' },
    { id: 'm2', name: 'Logic, Conditions & Loops' },
    { id: 'm3', name: 'Tasks, Lambdas & Recursion' },
    { id: 'm4', name: 'Lists & Maps' },
    { id: 'm5', name: 'Classes, Inheritance & Modules' },
    { id: 'm6', name: 'Errors, Tests & the CLI' },
    { id: 'm7', name: 'Data: table, stats & charts' },
    { id: 'm8', name: 'Animation, Cartoon & 3D' },
    { id: 'm9', name: 'Full-Stack Websites' },
    { id: 'm10', name: 'Authorized Security Labs' },
    { id: 'm11', name: 'Advanced Pentesting, Forensics & Honeypots' }
  ];

  function readProg() {
    try {
      var p = JSON.parse(localStorage.getItem(PROG_KEY) || '{}');
      return p && typeof p === 'object' ? p : {};
    } catch (e) { return {}; }
  }

  function saveProg(p) {
    try { localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch (e) {}
  }

  function isPassed(prog, id) {
    return !!(prog && prog[id] && prog[id].passed === true);
  }

  function passedCount() {
    var p = readProg();
    return MODULES.filter(function (m) { return isPassed(p, m.id); }).length;
  }

  function allPassed() {
    return passedCount() === MODULES.length;
  }

  function readRecord() {
    try {
      var r = JSON.parse(localStorage.getItem(CERT_KEY) || 'null');
      return r && typeof r === 'object' && r.id ? r : null;
    } catch (e) { return null; }
  }

  function writeRecord(r) {
    try { localStorage.setItem(CERT_KEY, JSON.stringify(r)); } catch (e) {}
  }

  function clearRecord() {
    try { localStorage.removeItem(CERT_KEY); } catch (e) {}
  }

  function slug(s) {
    return String(s || 'student').trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'student';
  }

  function getOpts(opts) {
    return opts || {};
  }

  function mount(opts) {
    opts = getOpts(opts);
    var doc = document;
    var lockedEl = opts.lockedEl || doc.getElementById('certLocked');
    var unlockedEl = opts.unlockedEl || doc.getElementById('certUnlocked');
    var canvas = opts.canvasEl || doc.getElementById('certCanvas');
    var sampleEl = opts.sampleEl || doc.getElementById('certSample');
    var nameInput = opts.nameInput || doc.getElementById('certNameInput');
    var downloadBtn = opts.downloadBtn || doc.getElementById('certDownload');
    var printBtn = opts.printBtn || doc.getElementById('certPrint');
    var msgEl = opts.msgEl || doc.getElementById('certMsg');
    var statusEl = opts.statusEl || doc.getElementById('certStatus');
    var listEl = opts.checklistEl || doc.getElementById('certChecklist');
    var barEl = opts.barEl || doc.getElementById('certBar');
    var idEl = opts.idEl || doc.getElementById('certIdText');
    var previewNote = opts.previewNote || doc.getElementById('certPreviewNote');
    var unmounted = false;
    var previewDate = new Date();
    var previewId = null;
    var lastRec = readRecord();
    if (lastRec) { previewId = lastRec.id; }
    else if (window.VajraCert) { previewId = window.VajraCert.makeId(previewDate); }

    function setMsg(text, bad) {
      if (!msgEl) return;
      msgEl.textContent = text || '';
      msgEl.style.color = bad ? '#fecaca' : '#a7f3d0';
    }

    function buildChecklist() {
      if (!listEl) return;
      var p = readProg();
      listEl.innerHTML = '';
      MODULES.forEach(function (m) {
        var ok = isPassed(p, m.id);
        var li = doc.createElement('li');
        var mark = doc.createElement('span');
        mark.className = 'ck ' + (ok ? 'ok' : 'pending');
        mark.textContent = ok ? '\u2713' : '\u25CB';
        var txt = doc.createElement('span');
        txt.textContent = 'Module ' + m.id.slice(1) + ' \u00B7 ' + m.name + ' \u2014 ' + (ok ? 'test passed' : 'test pending');
        li.appendChild(mark);
        li.appendChild(txt);
        listEl.appendChild(li);
      });
    }

    function ensureRecord(name) {
      var rec = readRecord();
      if (!rec) {
        rec = { name: name, dateISO: previewDate.toISOString(), id: previewId };
        writeRecord(rec);
      } else if (rec.name !== name) {
        rec.name = name;
        writeRecord(rec);
      }
      return rec;
    }

    function renderPreview(name) {
      if (!canvas || !window.VajraCert) return Promise.resolve();
      var rec = readRecord();
      var showName = name || 'Your Name Here';
      var dateISO = rec ? rec.dateISO : previewDate.toISOString();
      var id = rec ? rec.id : previewId;
      if (idEl) idEl.textContent = id;
      if (previewNote) {
        previewNote.textContent = name
          ? 'Live preview of your certificate \u2014 download the PNG or print / save as PDF.'
          : 'Type your full name to personalise the certificate, then download the PNG or print / save as PDF.';
      }
      return window.VajraCert.draw(canvas, { name: showName, date: dateISO, id: id }).then(function () {
        if (sampleEl && !unmounted) {
          sampleEl.style.display = 'none';
          canvas.style.display = 'block';
        }
      });
    }

    function refresh() {
      if (unmounted) return;
      var p = readProg();
      var count = passedCount();
      var open = count === MODULES.length;
      buildChecklist();
      if (statusEl) {
        statusEl.textContent = count + ' / ' + MODULES.length + ' module tests passed' +
          (open ? ' \u2014 certificate unlocked!' : ' \u2014 pass every module test to unlock your certificate.');
      }
      if (barEl) barEl.style.width = Math.round(count / MODULES.length * 100) + '%';
      if (lockedEl) lockedEl.style.display = open ? 'none' : '';
      if (unlockedEl) unlockedEl.style.display = open ? '' : 'none';
      if (!open) {
        if (canvas) canvas.style.display = 'none';
        if (sampleEl) sampleEl.style.display = '';
        return;
      }
      if (nameInput) {
        var rec = readRecord();
        if (!nameInput.value && rec && rec.name) nameInput.value = rec.name;
      }
      var name = nameInput ? nameInput.value.trim() : '';
      var valid = name.length >= 2;
      if (downloadBtn) downloadBtn.disabled = !valid;
      if (printBtn) printBtn.disabled = !valid;
      if (valid) ensureRecord(name);
      renderPreview(valid ? name : '');
    }

    function onNameInput() {
      var name = nameInput ? nameInput.value.trim() : '';
      var valid = name.length >= 2;
      if (downloadBtn) downloadBtn.disabled = !valid;
      if (printBtn) printBtn.disabled = !valid;
      if (valid) ensureRecord(name);
      setMsg(valid ? '' : 'Enter your full name (at least 2 characters) to unlock download.', !valid);
      renderPreview(valid ? name : '');
    }

    function onDownload() {
      if (!allPassed()) return;
      var name = nameInput ? nameInput.value.trim() : '';
      if (name.length < 2) { setMsg('Please enter your full name first.', true); if (nameInput) nameInput.focus(); return; }
      var rec = ensureRecord(name);
      if (!window.VajraCert) { setMsg('Certificate renderer is not loaded.', true); return; }
      window.VajraCert.draw(canvas, { name: name, date: rec.dateISO, id: rec.id }).then(function (c) {
        var ok = window.VajraCert.download(c, 'Vajra-Certificate-' + slug(name) + '.png');
        setMsg(ok ? 'Certificate downloaded \u2014 check your Downloads folder.' : 'Download failed. Open the site via http(s) and try again.', !ok);
      });
    }

    function onPrint() {
      if (!allPassed()) return;
      var name = nameInput ? nameInput.value.trim() : '';
      if (name.length < 2) { setMsg('Please enter your full name first.', true); if (nameInput) nameInput.focus(); return; }
      var rec = ensureRecord(name);
      if (!window.VajraCert) { setMsg('Certificate renderer is not loaded.', true); return; }
      window.VajraCert.draw(canvas, { name: name, date: rec.dateISO, id: rec.id }).then(function (c) {
        var ok = window.VajraCert.print(c, name);
        setMsg(ok ? 'Print dialog opened \u2014 choose "Save as PDF" to keep a PDF copy.' : 'Popup blocked. Allow popups for this site and try again.', !ok);
      });
    }

    if (nameInput) nameInput.addEventListener('input', onNameInput);
    if (downloadBtn) downloadBtn.addEventListener('click', onDownload);
    if (printBtn) printBtn.addEventListener('click', onPrint);
    var onStorage = function (e) {
      if (!e || e.key === PROG_KEY || e.key === CERT_KEY) refresh();
    };
    window.addEventListener('storage', onStorage);

    refresh();

    return {
      refresh: refresh,
      clearRecord: clearRecord
    };
  }

  window.VajraCertFlow = {
    MODULES: MODULES,
    PROG_KEY: PROG_KEY,
    CERT_KEY: CERT_KEY,
    readProg: readProg,
    saveProg: saveProg,
    isPassed: isPassed,
    passedCount: passedCount,
    allPassed: allPassed,
    readRecord: readRecord,
    clearRecord: clearRecord,
    mount: mount
  };
})();
