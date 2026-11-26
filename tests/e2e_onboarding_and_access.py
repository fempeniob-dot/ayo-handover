"""Run from the tests/ folder:  pip install playwright && playwright install chromium && python e2e_onboarding_and_access.py
Synthetic demo data only. Prints any page errors at the end."""
import asyncio
from playwright.async_api import async_playwright
import os
os.makedirs('shots',exist_ok=True)
errors=[]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2)
        page=await ctx.new_page()
        page.on('pageerror', lambda e: errors.append('PAGEERR '+str(e)))
        await page.goto('file://' + __import__('os').path.abspath('../app/ayo-app.html') + '')
        await page.click('.splash .skip'); await page.wait_for_timeout(500)
        await page.click('button:has-text("Create an account")')
        await page.fill('input[name=name]','Maria Lopez'); await page.fill('input[name=phone]','0917 222 3333'); await page.fill('input[name=email]','maria@test.ph'); await page.fill('input[name=password]','secret123')
        await page.click('button:has-text("Continue")'); await page.wait_for_timeout(200)
        for i in range(6): await page.keyboard.type(str(i+1))
        await page.click('button:has-text("Continue")'); await page.wait_for_timeout(200)
        await page.fill('input[name=dob]','1960-05-05'); await page.select_option('select[name=sex]','Female'); await page.fill('input[name=line]','5 Juan Luna'); await page.fill('input[name=brgy]','Mabolo')
        await page.click('button:has-text("Continue")'); await page.wait_for_timeout(200)
        await page.fill('input[name=ename]','Jose Lopez'); await page.select_option('select[name=erel]','Spouse'); await page.fill('input[name=ephone]','0917 222 4444')
        await page.click('button:has-text("Continue")'); await page.wait_for_timeout(200)
        await page.fill('textarea[name=history]','Knee pain'); await page.select_option('select[name=referral]','Not yet')
        await page.click('button:has-text("Continue")'); await page.wait_for_timeout(200)
        await page.screenshot(path='shots/reg5.png')
        await page.click('button:has-text("Create account")'); await page.wait_for_timeout(200)
        await page.check('input[name=privacy]'); await page.check('input[name=terms]')
        await page.click('button:has-text("Create account")'); await page.wait_for_timeout(400)
        await page.screenshot(path='shots/reg_home.png',full_page=True)
        print('view after reg:', await page.evaluate('S.view'), await page.evaluate('S.user.name'))
        # bad login
        await page.evaluate("A.logout()"); await page.fill('input[name=email]','nobody@x.com'); await page.click('button:has-text("Sign in")'); await page.wait_for_timeout(200)
        print('invalid shown:', await page.evaluate("document.querySelector('.field.invalid .err').textContent"))
        # role mismatch
        await page.fill('input[name=email]','krosales@demo.ayo'); await page.click('button:has-text("Sign in")'); await page.wait_for_timeout(200)
        print('still on login:', await page.evaluate('S.view'))
        # patient trying to open physician view
        await page.fill('input[name=email]','ramon@demo.ayo'); await page.click('button:has-text("Sign in")'); await page.wait_for_timeout(200)
        await page.evaluate("go('d_referral',{id:'r1'})"); await page.wait_for_timeout(200)
        await page.screenshot(path='shots/p_unauth.png')
        print('patient blocked text:', (await page.inner_text('#main'))[:60])
        print('access level physician->p2:', await page.evaluate("accessLevel(user('u_doc1'),'p2')"), ' provider2->p1:', await page.evaluate("accessLevel(user('u_pt2'),'p1')"))
        # keyboard: tab focus visible on first nav item
        await page.evaluate("go('p_home')"); await page.keyboard.press('Tab'); await page.keyboard.press('Tab')
        print('focused:', await page.evaluate("document.activeElement.outerHTML.slice(0,80)"))
        await b.close()
asyncio.run(main())
print('\n'.join(errors) or 'NO PAGE ERRORS')
