'use strict';
/*!
 * 리틀 뮤직 마스터 · 정적(파일 호스팅) 배포판 — 브라우저 안의 작은 서버
 * 원본 Cloudflare Pages + D1 구성요소(/api/session, /api/academy, /api/scores, /api/runs)를
 * 이 기기의 localStorage 로 옮겨 같은 화면 코드가 그대로 동작하게 합니다.
 */
(() => {
  const CONFIG = {"academyName":"우리 음악학원","ownerHash":"59a8b46cab289c5740eacfad38305265b7a846387aa32e281e66e2594c42951d","seed":{"schools":[{"id":"a2ef6de6-5f9e-4d2d-ace4-8724fde08678","name":"우리 음악학원","account":"seller","recipient":null,"token":null,"deadline":null,"until":null,"enabled":1,"games":3,"created":1797662303049,"pin":null,"attempts":0,"blocked":0,"plan":"legacy","joined_at":null,"trial_ends":null,"requested_at":null,"login":null,"password":null},{"id":"baked-academy-1","name":"우리 음악학원","account":null,"recipient":null,"token":"ae1d9bcb87a208a0c7bdf054e8b99558da202ce1da3b5f9a420f2e95682505e9","deadline":4102444800000,"until":null,"enabled":1,"games":3,"created":1797662303049,"pin":null,"attempts":0,"blocked":0,"plan":"legacy","joined_at":null,"trial_ends":null,"requested_at":null,"login":null,"password":null,"evergreen":1}],"classrooms":[{"id":"baked-classroom-1","school":"baked-academy-1","label":"참여 코드","account":null,"token":"d29755c5343a2a2a36244280b7b30bf84f0cb3a114b9bd5f47d947c39886682c","recipient":null,"deadline":4102444800000,"created":1797662303049,"evergreen":1}],"rounds":[{"owner":"seller","round_id":"2a586148-ec21-4d5b-853a-b5a3e7941db2","player":"야르","level":0,"points":1479,"wrong":1,"millis":8349,"finished_at":1797585798138,"timed":0,"combo":0},{"owner":"seller","round_id":"8925f540-0eb8-4dbe-8b3d-b7e596b7c99d","player":"야르","level":0,"points":1479,"wrong":1,"millis":8411,"finished_at":1797585835117,"timed":0,"combo":0},{"owner":"seller","round_id":"dd7f4faa-aa96-447f-a3a0-470f37ea281b","player":"야르","level":0,"points":2892,"wrong":16,"millis":57125,"finished_at":1797657873501,"timed":1,"combo":3}],"materials":[{"id":"8da27d81-bfb0-44b7-ab7c-5b2d5e8de74b","title":"겨울밤특강 3단계 교사용 정답","created":1797662303049,"visible":0},{"id":"0659e4a0-db2e-4b74-b338-60e64b3493bf","title":"겨울밤특강 3단계 학생용","created":1797662303049,"visible":0}]},"pdfs":{"8da27d81-bfb0-44b7-ab7c-5b2d5e8de74b":"materials/8da27d81-bfb0-44b7-ab7c-5b2d5e8de74b.pdf","0659e4a0-db2e-4b74-b338-60e64b3493bf":"materials/0659e4a0-db2e-4b74-b338-60e64b3493bf.pdf"}};
  const STORE_KEY = 'lmm.static.v1';
  const SESSION_KEY = 'lmm.session.v1';
  const nativeFetch = window.fetch ? window.fetch.bind(window) : null;

  /* ---------- 저장소 ---------- */
  const memory = {};
  function lsGet(k){ try { return localStorage.getItem(k); } catch { return memory[k] ?? null; } }
  function lsSet(k, v){ try { localStorage.setItem(k, v); } catch { memory[k] = v; } }
  function lsDel(k){ try { localStorage.removeItem(k); } catch { delete memory[k]; } }

  function freshStore(){
    return JSON.parse(JSON.stringify({
      schools: CONFIG.seed.schools,
      classrooms: CONFIG.seed.classrooms,
      rounds: CONFIG.seed.rounds,
      runs: [],
      materials: CONFIG.seed.materials,
      fees: null,
      sessions: {},
      uploads: {}
    }));
  }
  let store;
  try { const raw = lsGet(STORE_KEY); store = raw ? JSON.parse(raw) : freshStore(); } catch { store = freshStore(); }
  if(!store || typeof store !== 'object' || !Array.isArray(store.schools)) store = freshStore();
  const defaults = freshStore();
  for(const k of Object.keys(defaults)) if(store[k] === undefined || store[k] === null && k !== 'fees') store[k] = defaults[k];
  for(const k of ['schools','classrooms','rounds','runs','materials']) if(!Array.isArray(store[k])) store[k] = [];
  if(typeof store.sessions !== 'object' || !store.sessions) store.sessions = {};
  if(typeof store.uploads !== 'object' || !store.uploads) store.uploads = {};

  function save(){
    try { lsSet(STORE_KEY, JSON.stringify(store)); }
    catch(e) { console.warn('[lmm-static] 저장 공간이 부족해 기록을 저장하지 못했어요.', e); }
  }

  /* ---------- 공통 도우미 ---------- */
  const enc = s => new TextEncoder().encode(s);
  const hex = buf => Array.from(new Uint8Array(buf), x => x.toString(16).padStart(2, '0')).join('');
  async function sha256(text){ return hex(await crypto.subtle.digest('SHA-256', enc(text))); }
  async function pinHash(pin, id){
    const key = await crypto.subtle.importKey('raw', enc(pin), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt: enc(id), iterations: 100000}, key, 256));
  }
  function uuid(){
    if(crypto.randomUUID) return crypto.randomUUID();
    return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  }
  function randomHex(n){
    const a = crypto.getRandomValues(new Uint8Array(n/2));
    return Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
  }
  function createCode(){
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => chars[n % 32]).join('');
  }
  const kday = () => new Date(Date.now() + 32400000).toISOString().slice(0, 10);
  const monthStart = () => Date.parse(kday().slice(0, 7) + '-01T00:00:00+09:00');
  const dayMs = 86400000;
  const trialDuration = 14 * dayMs;
  const isMonthly = p => p === 'basic' || p === 'premium';
  function lastDay(start){
    const [year, month, day] = start.split('-').map(Number);
    const next = Date.UTC(year, month, day) - dayMs;
    return new Date(Math.min(next, Date.UTC(year, month + 1, 0))).toISOString().slice(0, 10);
  }
  function renewal(until, today){
    const from = until && until >= today ? new Date(Date.parse(until) + dayMs).toISOString().slice(0, 10) : today;
    return lastDay(from);
  }
  function allowedGames(s, now = Date.now()){
    if(s.plan === 'basic') return s.trial_ends && s.trial_ends > now ? s.games : 0;
    return s.plan === 'premium' || s.plan === 'legacy' ? s.games : 0;
  }
  function playerKey(name){ return String(name).normalize('NFC').replace(/\s+/gu, '').toUpperCase(); }
  function validPlayer(name){ return /^[\p{L}\p{N}_-]{1,12}$/u.test(name); }
  function earn(ms, wrong){ const bonus = Math.max(0, 100 - Math.floor(ms / 100)); return Math.max(10, 100 + bonus - 40 * wrong); }
  function runPoints(correct, combo, speed, remaining){
    if(!correct) return 0;
    return Math.round((100 + Math.min(10, combo - 1) * 5 + Math.floor(remaining * 40 / 1000)) * [.9, 1, 1.15][speed]);
  }
  function limitMs(level, index){
    const [first, last] = [[15, 8], [12, 6], [10, 5], [8, 3]][level];
    return Math.round((first - (first - last) * index / 19) * 10) * 100;
  }
  const schoolName = v => typeof v === 'string' ? v.trim().replace(/\s+/gu, ' ').slice(0, 40) : '';

  const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store'}});
  const reply = (data, status = 200) => json(data, status);
  const reject = (error, status = 403) => json({error}, status);

  function header(opts, name){
    const h = opts && opts.headers;
    if(!h) return null;
    if(typeof h.get === 'function') return h.get(name);
    const k = Object.keys(h).find(k => k.toLowerCase() === name.toLowerCase());
    return k !== undefined ? h[k] : null;
  }

  /* ---------- 세션과 맥락 ---------- */
  async function sessionUid(){
    const token = lsGet(SESSION_KEY);
    if(!token) return '';
    const h = await sha256(token);
    const s = store.sessions[h];
    if(s && s.expires > Date.now()) return s.uid || '';
    return '';
  }
  async function context(){
    const now = Date.now();
    for(const h of Object.keys(store.sessions)) if(store.sessions[h].expires <= now) delete store.sessions[h];
    const uid = await sessionUid();
    const seller = uid === 'seller';
    let school = uid ? store.schools.find(x => x.account === uid) : undefined;
    const classroom = (!school && uid) ? store.classrooms.find(c => c.account === uid) : undefined;
    if(classroom) school = store.schools.find(x => x.id === classroom.school);
    const ok = !!school && !!school.enabled && (!school.until || school.until >= kday());
    return {uid, seller, school, classroom, ok};
  }
  async function success(uid, ttl){
    const now = Date.now();
    for(const h of Object.keys(store.sessions)) if(store.sessions[h].expires <= now) delete store.sessions[h];
    const token = randomHex(64);
    store.sessions[await sha256(token)] = {uid, expires: now + ttl * 1000};
    save();
    lsSet(SESSION_KEY, token);
    return reply({ok: true});
  }

  /* ---------- /api/session ---------- */
  async function sessionPost(opts){
    let b = null;
    try { b = JSON.parse(opts.body); } catch { return reject('입력을 확인해 주세요.', 400); }
    if(!b || typeof b.action !== 'string') return reject('입력을 확인해 주세요.', 400);
    if(b.action === 'logout'){
      const token = lsGet(SESSION_KEY);
      if(token){ delete store.sessions[await sha256(token)]; save(); }
      lsDel(SESSION_KEY);
      return reply({ok: true});
    }
    const pwd = typeof b.password === 'string' ? b.password : '';
    const login = typeof b.login === 'string' ? b.login.trim().toLowerCase() : '';
    if(pwd.length > 128 || login.length > 32) return reject('입력을 확인해 주세요.', 400);
    if(b.action === 'owner'){
      if(await sha256(pwd) !== CONFIG.ownerHash) return reject('운영자 암호를 확인해 주세요.');
      return success('seller', 4 * 3600);
    }
    if(b.action === 'login'){
      const s = store.schools.find(x => x.login === login && x.account != null);
      const check = await pinHash(pwd, (s?.id || 'unavailable') + '-teacher');
      if(!s || s.password !== check) return reject('아이디와 비밀번호를 확인해 주세요.');
      if(!s.enabled || (s.until && s.until < kday())) return reject('학원 이용 기간과 상태를 판매자에게 확인해 주세요.');
      return success(s.account, 14 * 86400);
    }
    const bad = () => reject('코드가 맞는지, 등록 기한이 남았는지 확인해 주세요. 한 번 쓴 코드는 다시 쓸 수 없어요.');
    if(!['check', 'join'].includes(b.action) || typeof b.code !== 'string') return bad();
    const raw = b.code.toUpperCase().replace(/[\s-]/g, '');
    if(!/^[A-Z2-9]{16}$/.test(raw)) return bad();
    const hash = await sha256(raw);
    const now = Date.now(), today = kday();

    /* 수업용 기기(교실) 코드 */
    const room = store.classrooms.find(c => c.token === hash && c.deadline > now && (c.account == null || c.evergreen));
    const roomSchool = room ? store.schools.find(s => s.id === room.school) : null;
    if(room && roomSchool && roomSchool.enabled && (!roomSchool.until || roomSchool.until >= today)){
      if(b.action === 'check') return reply({name: roomSchool.name, plan: 'classroom'});
      if(room.account == null){
        const uid = 'room:' + room.id;
        room.account = uid;
        if(!room.evergreen){ room.token = null; room.deadline = null; }
        save();
        return success(uid, 90 * 86400);
      }
      if(room.evergreen) return success(room.account, 90 * 86400);
      return bad();
    }

    /* 학원(선생님) 코드 */
    const s = store.schools.find(x => x.token === hash && x.deadline > now && x.enabled && (!x.until || x.until >= today));
    if(!s || s.account === 'seller') return bad();
    if(b.action === 'check') return reply({name: s.name, plan: s.account ? 'reset' : s.plan});
    if(!/^[a-z0-9_-]{4,32}$/.test(login) || pwd.trim().length < 10 || pwd === login) return reject('아이디는 영문·숫자·밑줄·하이픈 4~32자, 암호는 10자 이상으로 정해 주세요.', 400);
    if(store.schools.some(x => x.id !== s.id && x.login === login)) return reject('이미 사용 중인 아이디이거나 만료된 코드예요. 다른 아이디로 다시 확인해 주세요.');
    const pass = await pinHash(pwd, s.id + '-teacher');
    const fresh = !s.account;
    const uid = s.account || 'school:' + s.id;
    const start = fresh && isMonthly(s.plan);
    s.account = uid; s.login = login; s.password = pass;
    s.joined_at = s.joined_at || now;
    if(start){ s.until = lastDay(today); if(s.plan === 'basic') s.trial_ends = now + trialDuration; }
    if(!s.evergreen){ s.token = null; s.deadline = null; }
    s.pin = null; s.attempts = 0; s.blocked = 0;
    save();
    return success(uid, 14 * 86400);
  }

  /* ---------- 랭킹 집계 ---------- */
  function scoreBoard(owner){
    const since = monthStart();
    const map = new Map();
    for(const r of store.rounds){
      if(r.owner !== owner) continue;
      const key = r.player + '|' + r.level;
      let a = map.get(key);
      if(!a){ a = {player: r.player, level: r.level, total: 0, best: 0, plays: 0, fastest: null, monthly: null, monthTotal: 0, errors: 0, time: 0}; map.set(key, a); }
      a.total += r.points; a.best = Math.max(a.best, r.points); a.plays += 1;
      a.errors += r.wrong; a.time += r.millis;
      if(r.timed === 1){
        a.fastest = a.fastest == null ? r.millis : Math.min(a.fastest, r.millis);
        if(r.finished_at >= since) a.monthly = a.monthly == null ? r.millis : Math.min(a.monthly, r.millis);
      }
      if(r.finished_at >= since) a.monthTotal += r.points;
    }
    const students = [...new Set(store.runs.filter(x => x.owner === owner).map(x => x.player))];
    return reply({rows: [...map.values()], students});
  }
  function runBoard(owner){
    const since = monthStart();
    const map = new Map();
    for(const r of store.runs){
      if(r.owner !== owner) continue;
      const key = r.player + '|' + r.level;
      let a = map.get(key);
      if(!a){ a = {player: r.player, level: r.level, monthBest: null, monthTotal: 0, monthPlays: 0, monthCombo: 0, best: 0, total: 0, plays: 0, combo: 0}; map.set(key, a); }
      a.best = Math.max(a.best, r.points); a.total += r.points; a.plays += 1; a.combo = Math.max(a.combo, r.combo);
      if(r.finished_at >= since){
        a.monthTotal += r.points; a.monthPlays += 1;
        a.monthBest = a.monthBest == null ? r.points : Math.max(a.monthBest, r.points);
        a.monthCombo = Math.max(a.monthCombo, r.combo);
      }
    }
    const students = [...new Set(store.rounds.filter(x => x.owner === owner).map(x => x.player))];
    return reply({rows: [...map.values()], students});
  }
  async function owner(req, game){
    const c = await context();
    const want = header(req, 'x-school');
    if(!c.ok || !c.school || want !== c.school.id || !(allowedGames(c.school) & game)) return null;
    return c.school.account || ('school:' + c.school.id);
  }

  /* ---------- /api/scores ---------- */
  async function scoresGet(opts){
    const uid = await owner(opts, 1);
    if(!uid) return reply({error: 'sign_in'}, 401);
    return scoreBoard(uid);
  }
  async function scoresPost(opts){
    const uid = await owner(opts, 1);
    if(!uid) return reply({error: 'sign_in'}, 401);
    const invalid = () => reply({error: 'invalid_round'}, 400);
    const raw = typeof opts.body === 'string' ? opts.body : '';
    if(raw.length > 4096) return invalid();
    let data; try { data = JSON.parse(raw); } catch { return invalid(); }
    if(typeof data?.player !== 'string' || typeof data.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(data.id) || !Number.isInteger(data.level) || data.level < 0 || data.level > 3 || !Array.isArray(data.notes) || data.notes.length !== 20) return invalid();
    const player = playerKey(data.player);
    if(!validPlayer(player)) return invalid();
    const timed = data.timed === 1 ? 1 : 0;
    let points = 0, wrong = 0, millis = 0, combo = 0, streak = 0;
    for(const [index, hit] of data.notes.entries()){
      if(!Number.isInteger(hit?.ms) || hit.ms < 0 || hit.ms > 86400000 || !Number.isInteger(hit.wrong) || hit.wrong < 0 || hit.wrong > 100000) return invalid();
      if(timed && hit.ms >= limitMs(data.level, index)) return invalid();
      streak = hit.wrong ? 0 : streak + 1; combo = Math.max(combo, streak);
      points += earn(hit.ms, hit.wrong); wrong += hit.wrong; millis += hit.ms;
    }
    if(!store.rounds.some(r => r.owner === uid && r.round_id === data.id)){
      store.rounds.push({owner: uid, round_id: data.id, player, level: data.level, points, wrong, millis, combo, timed, finished_at: Date.now()});
      save();
    }
    return scoreBoard(uid);
  }

  /* ---------- /api/runs ---------- */
  async function runsGet(opts){
    const uid = await owner(opts, 2);
    if(!uid) return reject('이용 권한을 확인해 주세요.');
    return runBoard(uid);
  }
  async function runsPost(opts){
    const uid = await owner(opts, 2);
    if(!uid) return reject('이용 권한을 확인해 주세요.');
    const invalid = () => reject('기록을 확인해 주세요.', 400);
    const raw = typeof opts.body === 'string' ? opts.body : '';
    if(raw.length > 5000) return invalid();
    let r; try { r = JSON.parse(raw); } catch { return invalid(); }
    if(typeof r?.player !== 'string' || !validPlayer(playerKey(r.player)) || typeof r.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(r.id) || ![0, 1, 2].includes(r.level) || ![0, 1, 2].includes(r.speed) || !Array.isArray(r.answers) || r.answers.length !== 20) return invalid();
    let correct = 0, combo = 0, streak = 0, points = 0;
    for(const a of r.answers){
      if(typeof a?.ok !== 'boolean' || !Number.isInteger(a.left) || a.left < 0 || a.left > 1000) return invalid();
      if(a.ok){ correct += 1; streak += 1; combo = Math.max(combo, streak); } else streak = 0;
      points += runPoints(a.ok, streak, r.speed, a.left);
    }
    if(!store.runs.some(x => x.owner === uid && x.id === r.id)){
      store.runs.push({owner: uid, id: r.id, player: playerKey(r.player), level: r.level, speed: r.speed, points, combo, answered: 20, correct, finished_at: Date.now()});
      save();
    }
    return runBoard(uid);
  }

  /* ---------- 워크지(PDF) ---------- */
  const maxFile = 12 * 1024 * 1024;
  const IDB_NAME = 'lmm-pdf', IDB_STORE = 'pdfs';
  function idbOpen(){
    return new Promise((res, rej) => {
      if(!window.indexedDB) return rej(new Error('no indexedDB'));
      const r = indexedDB.open(IDB_NAME, 1);
      r.onupgradeneeded = () => { const db = r.result; if(!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbPut(id, blob){
    const db = await idbOpen();
    return new Promise((res, rej) => { const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).put(blob, id); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  }
  async function idbGet(id){
    const db = await idbOpen();
    return new Promise((res, rej) => { const tx = db.transaction(IDB_STORE, 'readonly'); const rq = tx.objectStore(IDB_STORE).get(id); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error); });
  }
  async function manageFile(action, seller, data, form, plan){
    const allowed = plan === 'premium' ? [1, 2] : [1];
    if(action === 'library'){
      const rows = seller ? store.materials.slice() : store.materials.filter(m => allowed.includes(m.visible));
      rows.sort((a, b) => b.created - a.created);
      return reply({rows: rows.map(({uploaded, ...m}) => m)});
    }
    if(action === 'upload' && seller && form){
      const title = String(form.get('title') || '').trim().slice(0, 60), pdf = form.get('pdf');
      if(!title || !pdf || typeof pdf === 'string' || pdf.size > maxFile || pdf.size < 8) return reject('제목과 12MB 이하 PDF를 확인해 주세요.', 400);
      const head = new Uint8Array(await pdf.slice(0, 5).arrayBuffer());
      if(String.fromCharCode(...head) !== '%PDF-') return reject('제목과 12MB 이하 PDF를 확인해 주세요.', 400);
      const id = uuid();
      try { await idbPut(id, pdf); } catch { return reject('이 브라우저에서는 새 PDF 저장을 쓸 수 없어요.', 500); }
      store.materials.push({id, title, created: Date.now(), visible: 0, uploaded: true});
      save();
      return reply({ok: true});
    }
    if(typeof data.id !== 'string') return reject('자료를 확인해 주세요.', 400);
    const row = store.materials.find(m => m.id === data.id);
    if(!row || (!seller && !allowed.includes(row.visible))) return reject('현재 제공되는 자료가 아니에요.', 404);
    if(action === 'visibility' && seller && [0, 1, 2].includes(data.visible)){
      row.visible = data.visible; save(); return reply({ok: true});
    }
    if(action === 'download'){
      const headers = {'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="workbook.pdf"', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'};
      if(row.uploaded){
        const blob = await idbGet(row.id).catch(() => null);
        if(!blob) return reject('파일을 찾을 수 없어요.', 404);
        return new Response(blob, {status: 200, headers});
      }
      const url = CONFIG.pdfs[row.id];
      if(!url || !nativeFetch) return reject('파일을 찾을 수 없어요.', 404);
      const res = await nativeFetch(url);
      if(!res.ok) return reject('파일을 찾을 수 없어요.', 404);
      return new Response(await res.arrayBuffer(), {status: 200, headers});
    }
    return reject('판매자만 설정할 수 있어요.');
  }

  /* ---------- /api/academy ---------- */
  function summary(c){
    const s = c.school;
    return {now: Date.now(), signed: !!c.uid, seller: c.seller, classroom: !!c.classroom, active: c.ok,
      school: s ? {id: s.id, name: s.name, until: s.until || null, games: s.games, playable: c.ok ? allowedGames(s) : 0,
        plan: s.plan, trialEnds: s.trial_ends || null, requested: !c.classroom && !!s.requested_at, pin: c.classroom ? false : !!s.pin} : null};
  }
  async function academyGet(opts){
    return reply(summary(await context()));
  }

  async function academyPost(opts, form){
    const c = await context();
    const {uid, school: s, seller} = c;
    if(!uid) return reject('먼저 로그인해 주세요.', 401);
    if(form && !seller) return reject('판매자만 12MB 이하의 PDF를 올릴 수 있어요.');
    let b;
    if(form){ b = {action: 'upload', pin: form.get('pin')}; }
    else { try { b = JSON.parse(opts.body); } catch { b = null; } }
    if(!b || typeof b.action !== 'string') return reject('입력을 확인해 주세요.', 400);
    if(c.classroom) return reject('수업용 계정에서는 선생님 설정을 바꿀 수 없어요.');
    if(!s || !c.ok || s.id !== header(opts, 'x-school')) return reject('이용 가능한 학원 계정이 필요해요.');
    if(s.pin){
      if(s.blocked > Date.now()) return reject('잠시 후 다시 시도해 주세요.');
      if(!b.pin || typeof b.pin !== 'string' || await pinHash(b.pin, s.id) !== s.pin){
        if(b.pin){
          if(s.attempts >= 4) s.blocked = Date.now() + 300000;
          s.attempts = (s.attempts + 1) % 5;
          save();
        }
        return reject('선생님 비밀번호를 확인해 주세요.');
      }
      if(s.attempts){ s.attempts = 0; save(); }
    }

    if(['upload', 'library', 'visibility', 'download'].includes(b.action)){
      if(!seller && !isMonthly(s.plan)) return reject('워크지 구독이 필요해요.');
      return manageFile(b.action, seller, b, form, s.plan);
    }
    if(b.action === 'request' && s.plan === 'basic' && typeof b.wanted === 'boolean'){
      s.requested_at = b.wanted ? Date.now() : null; save(); return reply({ok: true});
    }
    if(b.action === 'rename' || b.action === 'password'){
      const name = schoolName(b.name);
      if(!name) return reject('학원 이름을 적어 주세요.');
      if(b.action === 'password' && !/^\d{6}$/.test(b.next || '')) return reject('비밀번호는 숫자 6자리예요.');
      s.name = name;
      if(b.action === 'password'){ s.pin = await pinHash(b.next, s.id); s.attempts = 0; s.blocked = 0; }
      save();
      return reply({ok: true});
    }
    if(b.action === 'report'){
      const jump = store.rounds.filter(r => r.owner === uid).sort((a, b2) => b2.finished_at - a.finished_at)
        .map(r => ({student: r.player, level: r.level, points: r.points, wrong: r.wrong, combo: r.combo, timed: r.timed, ms: r.millis, date: r.finished_at}));
      const run = store.runs.filter(r => r.owner === uid).sort((a, b2) => b2.finished_at - a.finished_at)
        .map(r => ({student: r.player, level: r.level, points: r.points, correct: r.correct, combo: r.combo, speed: r.speed, date: r.finished_at}));
      return reply({jump, run});
    }
    if(b.action === 'manage'){
      const list = seller ? store.schools.filter(a => a.id !== s.id).sort((a, b2) => b2.created - a.created).map(a => ({
        id: a.id, name: a.name, plan: a.plan, trialEnds: a.trial_ends || null, requestedAt: a.requested_at || null,
        nextUntil: renewal(a.until || null, kday()), joined: !!a.account, enabled: a.enabled, until: a.until || null,
        games: a.games, deadline: a.deadline || null, expired: !!a.until && a.until < kday()})) : [];
      const devices = store.classrooms.filter(x => x.school === s.id).sort((a, b2) => b2.created - a.created)
        .map(x => ({id: x.id, label: x.label, joined: x.account ? 1 : 0, deadline: x.deadline || null}));
      return reply({list, devices, pricing: store.fees || null, now: Date.now(), today: kday()});
    }
    if(b.action === 'pair'){
      const label = schoolName(b.label);
      if(!label) return reject('기기 이름을 입력해 주세요.');
      const raw = createCode();
      store.classrooms.push({id: uuid(), school: s.id, label, account: null, token: await sha256(raw), recipient: null, deadline: Date.now() + 7 * 86400000, created: Date.now()});
      save();
      return reply({token: raw});
    }
    if(b.action === 'unpair' && typeof b.id === 'string'){
      const i = store.classrooms.findIndex(x => x.school === s.id && x.id === b.id);
      if(i >= 0){ store.classrooms.splice(i, 1); save(); }
      return reply({ok: true});
    }
    if(!seller) return reject('판매자만 이용할 수 있어요.');

    if(b.action === 'import'){
      if(!Array.isArray(b.rounds) || !b.rounds.length || b.rounds.length > 25) return reject('이전 파일을 확인해 주세요.');
      const items = b.rounds;
      for(const r of items) if(!r || typeof r.player !== 'string' || !r.player.length || r.player.length > 32 || !/^[a-zA-Z0-9_-]{1,64}$/.test(r.round_id) || ![0, 1, 2, 3].includes(r.level) || ![0, 1].includes(r.timed) || ![r.points, r.wrong, r.millis, r.combo, r.finished_at].every(x => Number.isSafeInteger(x) && x >= 0)) return reject('파일 내용을 확인해 주세요.');
      let added = 0;
      for(const r of items){
        if(store.rounds.some(x => x.owner === uid && x.round_id === r.round_id)) continue;
        store.rounds.push({owner: uid, round_id: r.round_id, player: playerKey(r.player), level: r.level, points: r.points, wrong: r.wrong, millis: r.millis, timed: r.timed, combo: r.combo, finished_at: r.finished_at});
        added += 1;
      }
      if(s.name === '우리 음악학원' && schoolName(b.name)) s.name = schoolName(b.name);
      save();
      return reply({added});
    }
    if(b.action === 'prices'){
      if(![b.basic, b.premium].every(v => Number.isSafeInteger(v) && v > 0 && v < 1e9) || b.premium <= b.basic) return reject('일반보다 높은 프리미엄 월 금액을 원 단위로 입력해 주세요.', 400);
      store.fees = {basic: b.basic, premium: b.premium}; save();
      return reply({ok: true});
    }
    const target = (typeof b.id === 'string' && s.id !== b.id) ? store.schools.find(x => x.id === b.id) || null : null;
    if(b.action === 'upgrade' || b.action === 'renew'){
      if(!target?.account || !isMonthly(target.plan) || !target.enabled || b.expected !== target.until || b.from !== target.plan || !target.until) return reject('학원 상태가 바뀌었어요. 목록을 새로고침해 주세요.', 409);
      const upgrade = b.action === 'upgrade';
      if(upgrade && (target.plan !== 'basic' || target.until < kday())) return reject('구독 중인 일반 학원만 전환할 수 있어요.');
      const plan = upgrade ? 'premium' : b.plan;
      if(!isMonthly(plan)) return reject('등급을 골라 주세요.', 400);
      const until = upgrade ? target.until : renewal(target.until, kday());
      if(!upgrade && b.next !== until) return reject('이용 기간을 다시 확인해 주세요.', 409);
      if(!upgrade && plan !== target.plan && target.until >= kday()) return reject('구독이 끝난 뒤 등급을 변경해 주세요.');
      target.plan = plan; target.until = until;
      if(plan === 'premium') target.requested_at = null;
      save();
      return reply({ok: true, until, plan});
    }
    if(b.action === 'reissue' && target?.account && target.enabled){
      const raw = createCode();
      target.token = await sha256(raw); target.deadline = Date.now() + 7 * 86400000; save();
      return reply({token: raw});
    }
    if(b.action === 'switch' && target){
      target.enabled = b.enable ? 1 : 0; save(); return reply({ok: true});
    }
    const name = schoolName(b.name), until = b.until || null, games = b.games;
    if(!name || ![1, 2, 3].includes(games) || (until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || !Number.isFinite(Date.parse(until)) || new Date(until).toISOString().slice(0, 10) !== until))) return reject('학원명, 게임, 종료일을 확인해 주세요.');
    if(b.action === 'edit' && target){
      if(isMonthly(target.plan) && target.account && !until) return reject('월 구독 종료일을 입력해 주세요.');
      target.name = name; target.until = isMonthly(target.plan) && !target.account ? null : until; target.games = games; save();
      return reply({ok: true});
    }
    if(b.action === 'issue' && (!b.id || (target && !target.account))){
      if(until && until < kday()) return reject('종료일이 지났어요.');
      const raw = createCode();
      if(b.plan !== undefined && !isMonthly(b.plan) && b.plan !== 'legacy') return reject('등급을 확인해 주세요.', 400);
      const plan = b.plan || target?.plan || 'legacy';
      const data = {name, plan, until: isMonthly(plan) ? null : until, games, token: await sha256(raw), recipient: null, deadline: Date.now() + 7 * 86400000, enabled: 1};
      if(target){ Object.assign(target, data); }
      else store.schools.push({id: uuid(), created: Date.now(), account: null, login: null, password: null, pin: null, attempts: 0, blocked: 0, joined_at: null, trial_ends: null, requested_at: null, ...data});
      save();
      return reply({token: raw});
    }
    return reject('처리할 수 없는 요청이에요.');
  }

  /* ---------- 가로채기 ---------- */
  async function handle(name, method, opts){
    if(name === 'session') return sessionPost(opts);
    if(name === 'academy') return method === 'POST' ? academyPost(opts, (typeof FormData !== 'undefined' && opts.body instanceof FormData) ? opts.body : null) : academyGet(opts);
    if(name === 'scores') return method === 'POST' ? scoresPost(opts) : scoresGet(opts);
    if(name === 'runs') return method === 'POST' ? runsPost(opts) : runsGet(opts);
    return reject('찾을 수 없는 요청이에요.', 404);
  }

  window.fetch = function(input, init){
    let url;
    try { url = new URL(typeof input === 'string' ? input : (input && input.url) || String(input), location.href); }
    catch { return nativeFetch(input, init); }
    const m = url.pathname.match(/\/api\/(session|academy|scores|runs)\/?$/);
    if(!m) return nativeFetch ? nativeFetch(input, init) : Promise.reject(new Error('fetch unavailable'));
    const opts = Object.assign({}, init || {});
    if(input && typeof input !== 'string' && !init) opts.method = input.method;
    const method = String(opts.method || 'GET').toUpperCase();
    return handle(m[1], method, opts).catch(err => {
      console.error('[lmm-static]', err);
      return reject('잠시 후 다시 시도해 주세요. 문제가 계속되면 운영자에게 문의해 주세요.', 500);
    });
  };

  /* ---------- 쪽 이동 ---------- */
  const page = document.body && document.body.dataset ? document.body.dataset.lmm : '';
  if(page === 'entry'){
    (async () => {
      try {
        const token = lsGet(SESSION_KEY);
        if(!token) return;
        const sess = store.sessions[await sha256(token)];
        if(!sess || sess.expires <= Date.now()) return;
        const c = await context();
        if(c.ok) location.replace('app.html');
      } catch {}
    })();
  }
  window.LMM_STATIC = {config: {academyName: CONFIG.academyName}, storageKey: STORE_KEY};
})();
