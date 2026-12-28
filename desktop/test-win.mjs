// Smoke-test the actual executable with an isolated save directory.
import { _electron as electron } from 'playwright-core';
import { mkdir, mkdtemp } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const shots = path.join(root,'shots');
await mkdir(shots,{recursive:true});
const userData = await mkdtemp(path.join(shots,'win-test-'));
const build = path.join(root,'dist','OutInTheCold-win32-x64','弃于寒冬.exe');
const unpacked = process.argv[2] ? path.resolve(process.argv[2]) : build;
async function test(executablePath,resume) {
  const app = await electron.launch({
    executablePath, args:['--mute-audio','--user-data-dir='+userData],timeout:60000
  });
  let page;
  const errors=[];
  try {
    page = await app.firstWindow({timeout:60000});
    page.setDefaultTimeout(120000);
    // waitForFunction uses eval in the page. Keep the release CSP intact.
    async function until(expression) {
      const end=Date.now()+120000;
      while(!await page.evaluate(expression)){
        if(Date.now()>end)throw new Error('Timed out waiting for '+expression);
        await new Promise(resolve=>setTimeout(resolve,125));
      }
    }
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250));});
    const state=await app.evaluate(({app})=>({
      data:app.getPath('userData'), name:app.getName(), packaged:app.isPackaged
    }));
    console.log('Profile',state);
    assert.equal(state.data,userData);
    assert(state.packaged);
    await until('window.__ready || window.__fatal || window.__errors?.length');
    assert.equal(page.url(),'cold://game/index.html');
    assert(await page.evaluate('!!window.__ready && typeof require==="undefined" && !!__G.renderer.getContext()'));
    await page.waitForSelector('#boot',{state:'hidden'});
    if(resume) {
      assert.equal(await page.evaluate("localStorage.getItem('tiema_ck')"),'10');
      assert.equal(await page.locator('[data-pref=sens]').inputValue(),'0.85');
      assert(await page.locator('[data-a=cont]').isVisible());
      console.log('PASS relaunch, checkpoint and saved sensitivity');
    } else {
      await page.click('[data-p=set]');
      assert.equal(await page.locator('[data-motion=steady]').getAttribute('aria-pressed'),'true');
      await page.locator('[data-pref=sens]').fill('0.85');
      await page.locator('.m-side.on').evaluate(e=>e.scrollTop=0);
      await page.waitForTimeout(350);
      await page.screenshot({path:path.join(shots,'win-settings.png')});
      await page.keyboard.press('Escape');
      await page.keyboard.press('F11');
      await until('!!document.fullscreenElement');
      await page.keyboard.press('F11');
      await until('!document.fullscreenElement');
      await page.click('[data-p=new]');
      await page.click('[data-go=recruit]');
      await until('__input.locked || __input.lockFailed');
      assert(await page.evaluate('!!document.pointerLockElement && !__input.lockFailed'));
      await page.keyboard.press('Space');
      await until("!__G.opening && __G.state==='play' && !__G.paused && __G.t>.5");
      await page.keyboard.down('w');
      await until('__P.moving && __P.enabled && __G.t>2');
      await page.keyboard.up('w');
      await until('__G.t>3.1');
      await page.screenshot({path:path.join(shots,'win-play.png')});
      await page.keyboard.press('Escape');
      await until('__G.paused && !document.pointerLockElement');
      await page.click('[data-a=resume]');
      await until('!__G.paused && !!document.pointerLockElement');
      console.log('PASS packaged WebGL, F11, new campaign, skip, W, pointer lock, Esc, resume');
    }
    assert.deepEqual(await page.evaluate('window.__errors'),[]);
    assert.deepEqual(errors,[]);
  } catch (err) {
    console.error('renderer errors',errors);
    if(page && !page.isClosed())console.error(await page.evaluate(`({
      url:location.href,boot:document.querySelector('#boot-msg')?.textContent,
      fatal:window.__fatal,errors:window.__errors?.slice(0,2),state:window.__G?.state,
      paused:window.__G?.paused,lock:!!document.pointerLockElement,
      ck:localStorage.getItem('tiema_ck')})`).catch(String));
    throw err;
  } finally { await app.close(); }
}
await test(unpacked,false);
await test(build,true);
