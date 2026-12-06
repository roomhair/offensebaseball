// ブラウザでの動作確認： node tools/e2e.js [shotDir]
const { chromium } = require('playwright');
const path = require('path');
const shotDir = process.argv[2] || '/tmp';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const url = 'file://' + path.resolve(__dirname, '../dist/index.html');
  await page.goto(url);
  const shot = n => page.screenshot({ path: `${shotDir}/${n}.png`, fullPage: true });
  const click = async sel => { await page.click(sel); await page.waitForTimeout(150); };
  await shot('01_title');
  await click('[data-act="new"]');
  await page.fill('#ng-school', '桜ヶ丘高校');
  await click('[data-act="ng-pick"]'); await click('[data-act="start-new"]'); await click('[data-act="start-yes"]'); // 確認ダイアログではい
  await shot('02_home');
  // 選手詳細
  await click('.pn');
  await shot('03_detail');
  await click('[data-act="modal-back"]');
  // オーダー
  await click('[data-act="go-order"]');
  await click('[data-k="L0"]'); await click('[data-k="L3"]');
  await shot('04_order');
  await click('[data-act="go-home"]');
  // 設定を「はやい」に
  await click('[data-act="gear"]'); await click('#gear-menu [data-act="open-settings"]'); await click('[data-act="set-speed"][data-v="3"]');
  await click('[data-act="modal-back"]');
  // 練習試合
  await click('[data-act="tk-pick"]'); // 特訓：選手を1人選んで開始
  await click('[data-act="play-practice"]');
  await page.waitForTimeout(500);
  // ページ内で自動打撃：投球到達の瞬間に「打つ」、走者がいれば盗塁、時々バント
  const playLog = await page.evaluate(() => new Promise(res => {
    const log = []; let pitches = 0, last = null; const t0 = performance.now();
    (function tick() {
      const S = BB.getState(), m = S && S.match, mc = BB.UI.mc;
      if (!m || m.finished || pitches >= 30 || performance.now() - t0 > 150000) return res({ pitches, log, R: m && m.R, finished: m && m.finished, inning: m && m.inning, mlog: m && m.log.map(l => l.t) });
      if (mc && mc.state === 'defense' && Math.random() < 0.3) { const fb = document.getElementById('fieldbox'); fb && fb.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }
      if (BB.battingSide(m) === 'us' && mc && mc.state === 'idle') {
        if (BB.canSteal(m) && !m.stealDone && !m.stealCall) { BB.matchInput('steal'); log.push('steal-call'); }
      }
      if (BB.battingSide(m) === 'us' && mc && mc.state === 'flight' && !mc.input && mc.pitch !== last) {
        pitches++; last = mc.pitch;
        if (pitches % 9 === 0) { BB.matchInput('bunt'); log.push('bunt'); }
        else if (mc.pitch.inZone || Math.random() < 0.2) {
          const wait = mc.tArrive - performance.now() + (Math.random() * 40 - 20);
          setTimeout(() => { BB.matchInput('swing'); }, Math.max(0, wait));
          log.push('swing');
        } else log.push('take');
      }
      setTimeout(tick, 30);
    })();
  }));
  // ブラウザ上でもストライクゾーンが正しく働くか（他のファイルと名前がぶつかって判定が壊れていないか）
  const zchk = await page.evaluate(() => { const S = BB.getState(), m = S.match; let z = 0, n = 3000; for (let i = 0; i < n; i++) { if (BB.genPitch(m).inZone) z++; } return { center: BB.zoneHit({ zx: 0, zy: 0 }), tip: BB.zoneHit({ zx: 0, zy: -1.1 }), far: BB.zoneHit({ zx: 0, zy: -1.6 }), rate: z / n }; });
  console.log('zone', JSON.stringify(zchk));
  if (!(zchk.center && zchk.tip && !zchk.far && zchk.rate > 0.3 && zchk.rate < 0.7)) errors.push('zone check failed: ' + JSON.stringify(zchk));
  console.log('play', JSON.stringify({ pitches: playLog.pitches, R: playLog.R, inning: playLog.inning, acts: playLog.log.slice(0, 40).join(',') }));
  console.log(playLog.mlog.join('\n'));
  await shot('05_match');
  // 残りはAPIで消化して結果画面へ
  await page.evaluate(() => { const S = BB.getState(); BB.UI.fv && BB.UI.fv.destroy(); BB.simWhole(S.match, 'smart'); BB.go('match'); });
  await page.waitForSelector('[data-act="m-result"]', { timeout: 20000 });
  await click('[data-act="m-result"]');
  await shot('06_result');
  await click('[data-act="go-growth"]');
  await shot('07_growth');
  if (await page.$('[data-act="go-awaken"]')) { await click('[data-act="go-awaken"]'); await shot('07b_awaken'); while (await page.$('[data-act="go-awaken-status"]')) await click('[data-act="go-awaken-status"]'); }   // 覚醒の画面のあと、覚醒した選手のステータスを1人ずつ見る
  await click('[data-act="go-next"]');
  // 残りの特訓はAPIで消化（5回行うと夏の大会へ）
  await page.evaluate(() => { const S = BB.getState(); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); } BB.go('home'); });
  await click('[data-act="enter-tournament"]');
  await shot('08_bracket');
  // 大会をAPIで進める（UIの結果画面も経由）
  for (let g = 0; g < 12; g++) {
    const ph = await page.evaluate(() => BB.getState().phase);
    if (ph !== 'pref' && ph !== 'nat') break;
    await page.evaluate(ph => { BB.go('bracket', { stage: ph }); }, ph);
    await click(`[data-act="play-tourney"][data-stage="${ph}"]`);
    await click('[data-act="start-match"]');
    await page.evaluate(() => { const S = BB.getState(); BB.UI.fv && BB.UI.fv.destroy(); BB.simWhole(S.match, 'smart'); BB.go('match'); });
    await page.waitForSelector('[data-act="m-result"]', { timeout: 20000 });
    await click('[data-act="m-result"]');
    await click('[data-act="go-growth"]');
    if (await page.$('[data-act="go-awaken"]')) { await click('[data-act="go-awaken"]'); await shot('07b_awaken'); }
    if (!(await page.$('[data-act="go-next"]'))) break;   // 敗退してシーズン終了：次へのボタンはない
    await click('[data-act="go-next"]');
  }
  await shot('09_last_result');
  await page.evaluate(() => BB.go('tourneyEnd'));
  await shot('10_tourney_end');
  await click('[data-act="do-retire"]');
  await click('[data-act="draft-all"]');
  await shot('11_retire');
  await click('[data-act="do-newyear"]');
  // 冬の成長の画面 → 新入生の入部へ
  await shot('12_winter'); await click('[data-act="go-freshmen"]');
  // 新入部員を、部員A〜Cの3セットから選ぶ
  await shot('12a_freshmen');
  await click('.ng-card[data-v="2"]'); await click('.ng-card[data-v="2"]'); await click('.ng-card[data-v="1"]'); await click('#fr-start'); await click('[data-act="fr-yes"]');
  await shot('12_newyear');
  // 再読み込みで保持されるか
  const before = await page.evaluate(() => ({ y: BB.getState().year, n: BB.getState().players.length, h: BB.getState().history.length }));
  await page.reload();
  await click('[data-act="continue"]');
  const after = await page.evaluate(() => ({ y: BB.getState().year, n: BB.getState().players.length, h: BB.getState().history.length }));
  console.log('reload check', JSON.stringify(before), JSON.stringify(after));
  await shot('13_after_reload');
  // 数年分をAPIで進め、プロ選手画面を確認
  await page.evaluate(() => {
    const S = BB.getState();
    for (let y = 0; y < 4; y++) {
      while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[Math.floor(Math.random() * S.players.length)].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); } BB.enterTournament(S);
      while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') { BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
      BB.retireSeniors(S); BB.newYear(S);
    }
    // プロ選手が出なかった場合はテスト用に1人を指名済みにはしない（実データのみ）
    BB.autosave(S); BB.go('home');
  });
  await click('[data-act="gear"]'); await click('#gear-menu [data-act="open-info"]'); await click('.modal [data-act="open-proteam"]');
  await shot('14_proteam');
  const hasPro = await page.$('.modal .pn');
  if (hasPro) { await hasPro.click(); await page.waitForTimeout(200); await shot('15_pro_detail'); }
  for (let i = 0; i < 4; i++) await page.keyboard.press('Escape');
  await click('[data-act="go-records"]');
  await shot('16_records');
  // 天才・覚醒・世代No.1の表示確認（テスト用に状態を作る）
  await page.evaluate(() => {
    const S = BB.getState(); const p = S.players[0]; BB.makeGenius(p, 'meet'); p.meet = 105; BB.autosave(S);
    S.season.lastGrowth = { label: 'テスト', official: true, growth: [], awaken: [{ pid: p.id, name: p.name, pos: p.pos, ups: [{ k: 'meet', before: 92, after: 105 }, { k: 'speed', before: 60, after: 74 }] }] };
    BB.go('awaken');
  });
  await page.waitForTimeout(900);
  await shot('18_awaken_forced');
  await page.evaluate(() => BB.go('home'));
  await shot('19_home_genius');
  await page.evaluate(() => { const S = BB.getState(); BB.showPlayer(S.players[0].id); });
  await shot('19b_genius_detail');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  // スマホ幅
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => BB.go('home'));
  await shot('17_mobile_home');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  console.log('mobile overflow:', overflow);
  console.log('pros:', await page.evaluate(() => BB.getState().pros.length));
  console.log(errors.length ? errors.join('\n') : 'no errors');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
