/**
 * PlaceTrack - Prompt 11 Logo Border & Focus Verification
 * Verifies:
 * 1. Brand logo outer container in Recruiter, Student, and Admin portal headers has no permanent border, outline, or ring.
 * 2. Clicking the logo with a mouse does NOT trigger any blue outline or ring.
 * 3. Navigating with keyboard Tab DOES show accessible :focus-visible indicator.
 * 4. Captures high-res screenshot of Recruiter Dashboard confirming clean layout.
 */

import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FRONTEND_PORT = 5186;
const SCREENSHOTS_DIR = path.join(os.tmpdir(), 'placetrack-test-screenshots');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function runLogoBorderFixVerification() {
  console.log('================================================================');
  console.log('   PROMPT 11 - LOGO BORDER & FOCUS ACCESSIBILITY VERIFICATION   ');
  console.log('================================================================\n');

  let frontendServer = null;
  let browser = null;
  const results = [];

  const record = (category, name, passed, details = '') => {
    results.push({ category, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [${category}] ${name}${details ? ' - ' + details : ''}`);
  };

  try {
    // 1. Start Static Server for compiled frontend bundle
    const feApp = express();
    const distPath = path.join(__dirname, '../../frontend/dist');
    feApp.use(express.static(distPath));
    feApp.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));

    await new Promise((resolve, reject) => {
      frontendServer = feApp.listen(FRONTEND_PORT, '127.0.0.1', () => {
        console.log(`🌐 Frontend Static Server listening on http://127.0.0.1:${FRONTEND_PORT}`);
        resolve();
      });
      frontendServer.on('error', reject);
    });

    // 2. Launch Playwright Chrome
    browser = await chromium.launch({ channel: 'chrome', headless: true });

    const createSession = async (role, userProfile = {}) => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });

      const mockUser = {
        _id: '674c10000000000000000001',
        email: `${role}@placetrack.edu`,
        role: role,
        ...userProfile
      };

      await context.addInitScript(({ mockUser }) => {
        localStorage.setItem('placetrack_token', 'mock-jwt-token-xyz');
        localStorage.setItem('placetrack_user', JSON.stringify(mockUser));
      }, { mockUser });

      const page = await context.newPage();

      await page.route('**/api/**', async (route) => {
        const url = route.request().url();

        if (url.includes('/auth/me')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, data: mockUser })
          });
        }

        if (url.includes('/companies/my-company')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: {
                _id: '674c10000000000000000002',
                companyName: 'Apex Cloud Innovations',
                verificationStatus: 'verified'
              }
            })
          });
        }

        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [] })
        });
      });

      await page.goto(`http://127.0.0.1:${FRONTEND_PORT}/${role}/dashboard`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);

      return { context, page };
    };

    // =================================================================
    // 1. RECRUITER PORTAL - LOGO BORDER AUDIT
    // =================================================================
    console.log('\n--- 1. AUDITING RECRUITER PORTAL LOGO CONTAINER ---');
    {
      const { context, page } = await createSession('recruiter', {
        recruiterProfile: { companyName: 'Apex Cloud Innovations', verificationStatus: 'verified' }
      });

      const brandLink = page.locator('aside a:has(span:has-text("PlaceTrack"))').first();
      await brandLink.waitFor({ state: 'visible', timeout: 5000 });

      // Check initial state (page load without user interaction)
      const initialStyles = await brandLink.evaluate((el) => {
        const comp = window.getComputedStyle(el);
        return {
          borderWidth: comp.borderWidth,
          borderStyle: comp.borderStyle,
          outlineStyle: comp.outlineStyle,
          outlineWidth: comp.outlineWidth,
          boxShadow: comp.boxShadow
        };
      });

      const hasNoInitialBorder = (initialStyles.borderWidth === '0px' || initialStyles.borderStyle === 'none');
      const hasNoInitialOutline = (initialStyles.outlineStyle === 'none' || initialStyles.outlineWidth === '0px');
      const hasNoInitialShadow = initialStyles.boxShadow === 'none' || initialStyles.boxShadow === '';
      record('Recruiter Logo', 'Initial state: Zero border, zero outline, zero ring', hasNoInitialBorder && hasNoInitialOutline && hasNoInitialShadow, `border=${initialStyles.borderWidth}, outline=${initialStyles.outlineStyle}, shadow=${initialStyles.boxShadow}`);

      // Perform direct MOUSE CLICK on the logo container
      await brandLink.click();
      await page.waitForTimeout(300);

      // Evaluate computed styles AFTER mouse click
      const clickStyles = await brandLink.evaluate((el) => {
        const comp = window.getComputedStyle(el);
        return {
          outlineStyle: comp.outlineStyle,
          outlineWidth: comp.outlineWidth,
          boxShadow: comp.boxShadow,
          isFocused: el.matches(':focus'),
          isFocusVisible: el.matches(':focus-visible')
        };
      });

      const hasBlueRingOnMouseClick = clickStyles.boxShadow && clickStyles.boxShadow !== 'none' && (
        clickStyles.boxShadow.includes('rgb(59, 130, 246)') ||
        clickStyles.boxShadow.includes('rgb(37, 99, 235)')
      );
      const hasOutlineOnMouseClick = clickStyles.outlineStyle !== 'none' && clickStyles.outlineWidth !== '0px';

      record('Recruiter Logo', 'Mouse click: DOES NOT produce a blue outline or ring', !hasBlueRingOnMouseClick && !hasOutlineOnMouseClick, `outline=${clickStyles.outlineStyle}, shadow=${clickStyles.boxShadow}`);
      record('Recruiter Logo', 'Mouse click: :focus-visible is false (not triggered by mouse)', clickStyles.isFocusVisible === false, `focusVisible=${clickStyles.isFocusVisible}`);

      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'recruiter-dashboard-fixed-desktop.png') });
      console.log('   📸 Saved screenshot: recruiter-dashboard-fixed-desktop.png');

      // Now test KEYBOARD TAB NAVIGATION
      // Reload page to reset focus
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForTimeout(300);

      // Press Tab to focus the first interactive element (brand link)
      await page.keyboard.press('Tab');
      let isFocused = await brandLink.evaluate((el) => el === document.activeElement);
      if (!isFocused) {
        await page.keyboard.press('Tab');
        isFocused = await brandLink.evaluate((el) => el === document.activeElement);
      }

      const tabStyles = await brandLink.evaluate((el) => {
        const comp = window.getComputedStyle(el);
        return {
          isFocused: el.matches(':focus'),
          isFocusVisible: el.matches(':focus-visible'),
          boxShadow: comp.boxShadow,
          outlineStyle: comp.outlineStyle
        };
      });

      const hasAccessibleFocusIndicator = tabStyles.isFocusVisible && (
        (tabStyles.boxShadow && tabStyles.boxShadow !== 'none') ||
        (tabStyles.outlineStyle && tabStyles.outlineStyle !== 'none')
      );
      record('Recruiter Logo', 'Keyboard Tab: Accessible focus indicator triggers on Tab', hasAccessibleFocusIndicator, `focusVisible=${tabStyles.isFocusVisible}, shadow=${tabStyles.boxShadow}`);

      await context.close();
    }

    // =================================================================
    // 2. STUDENT PORTAL - LOGO BORDER AUDIT
    // =================================================================
    console.log('\n--- 2. AUDITING STUDENT PORTAL LOGO CONTAINER ---');
    {
      const { context, page } = await createSession('student');
      const brandLink = page.locator('aside a:has(span:has-text("PlaceTrack"))').first();
      await brandLink.waitFor({ state: 'visible', timeout: 5000 });

      // Click
      await brandLink.click();
      await page.waitForTimeout(300);

      const clickStyles = await brandLink.evaluate((el) => {
        const comp = window.getComputedStyle(el);
        return {
          outlineStyle: comp.outlineStyle,
          boxShadow: comp.boxShadow,
          isFocusVisible: el.matches(':focus-visible')
        };
      });

      const hasBlueRing = clickStyles.boxShadow && clickStyles.boxShadow !== 'none' && (
        clickStyles.boxShadow.includes('rgb(59, 130, 246)') || clickStyles.boxShadow.includes('rgb(37, 99, 235)')
      );
      record('Student Logo', 'Mouse click: Zero blue ring or outline', !hasBlueRing && clickStyles.outlineStyle === 'none');

      await context.close();
    }

    // =================================================================
    // 3. ADMIN PORTAL - LOGO BORDER AUDIT
    // =================================================================
    console.log('\n--- 3. AUDITING ADMIN PORTAL LOGO CONTAINER ---');
    {
      const { context, page } = await createSession('admin');
      const brandLink = page.locator('aside a:has(span:has-text("PlaceTrack"))').first();
      await brandLink.waitFor({ state: 'visible', timeout: 5000 });

      // Click
      await brandLink.click();
      await page.waitForTimeout(300);

      const clickStyles = await brandLink.evaluate((el) => {
        const comp = window.getComputedStyle(el);
        return {
          outlineStyle: comp.outlineStyle,
          boxShadow: comp.boxShadow,
          isFocusVisible: el.matches(':focus-visible')
        };
      });

      const hasBlueRing = clickStyles.boxShadow && clickStyles.boxShadow !== 'none' && (
        clickStyles.boxShadow.includes('rgb(59, 130, 246)') || clickStyles.boxShadow.includes('rgb(37, 99, 235)')
      );
      record('Admin Logo', 'Mouse click: Zero blue ring or outline', !hasBlueRing && clickStyles.outlineStyle === 'none');

      await context.close();
    }

    // =================================================================
    // SUMMARY
    // =================================================================
    console.log('\n================================================================');
    console.log('   PROMPT 11 - VERIFICATION SUMMARY                             ');
    console.log('================================================================');
    const totalPassed = results.filter(r => r.passed).length;
    console.log(`Total Checks: ${results.length} | Passed: ${totalPassed} | Failed: ${results.length - totalPassed}`);

    if (totalPassed === results.length) {
      console.log('\n🎉 ALL LOGO BORDER & FOCUS ACCESSIBILITY CHECKS PASSED!\n');
    } else {
      console.error('\n❌ SOME CHECKS FAILED.\n');
      process.exitCode = 1;
    }

  } catch (err) {
    console.error('Fatal Verification Error:', err);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    if (frontendServer) frontendServer.close();
    process.exit();
  }
}

runLogoBorderFixVerification();
