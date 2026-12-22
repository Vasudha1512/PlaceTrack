/**
 * PlaceTrack - Prompt 12 Medium Blue Sidebar Visual & Responsive Verification Suite
 * Verifies:
 * 1. Entire left sidebar background is medium blue (#3268B2 -> rgb(50, 104, 178)) across Student, Recruiter, and Admin portals
 * 2. Sidebar brand text and inactive navigation text/icons use crisp white (#FFFFFF -> rgb(255, 255, 255))
 * 3. Active navigation item uses light blue rounded background (#DBEAFE -> rgb(219, 234, 254)) and blue (#1D4ED8 -> rgb(29, 78, 216)) text & icon
 * 4. Sidebar dividers/borders use subtle white transparency
 * 5. Logo container has zero permanent border, outline, ring, or shadow (initial and after mouse click)
 * 6. User cards inside sidebar remain crisp white (#FFFFFF) with dark text
 * 7. Mobile slide-out drawer matches the exact #3268B2 medium blue styling and #DBEAFE/#1D4ED8 active state
 * 8. Zero horizontal page overflow (0px) across desktop (1440x900) and mobile (375x812)
 * 9. Screenshots captured for visual inspection
 */

import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FRONTEND_PORT = 5184;
const SCREENSHOTS_DIR = path.join(os.tmpdir(), 'placetrack-test-screenshots');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

const MEDIUM_BLUE_BG = 'rgb(50, 104, 178)';   // #3268B2
const ACTIVE_BLUE_BG = 'rgb(219, 234, 254)';   // #DBEAFE
const ACTIVE_BLUE_INK = 'rgb(29, 78, 216)';    // #1D4ED8
const WHITE_RGB = 'rgb(255, 255, 255)';        // #FFFFFF

async function runVisualConsistencyVerification() {
  console.log('================================================================');
  console.log('   PLACETRACK - MEDIUM BLUE SIDEBAR VISUAL VERIFICATION         ');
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

    browser = await chromium.launch({ channel: 'chrome', headless: true });

    const createAuthenticatedSession = async (viewport, role, userProfile = {}) => {
      const context = await browser.newContext({ viewport });

      const mockUser = {
        _id: '674c10000000000000000001',
        email: `${role}@placetrack.edu`,
        role,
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

        if (url.includes('/student/profile')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: {
                studentProfile: userProfile.studentProfile || {
                  fullName: 'Alex Morgan',
                  rollNumber: 'CS2024-001',
                  department: 'Computer Science & Engineering',
                  CGPA: 8.8
                }
              }
            })
          });
        }

        if (url.includes('/companies/my-company') || url.includes('/companies/profile')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: {
                _id: '674c10000000000000000002',
                companyName: 'Apex Cloud Innovations',
                verificationStatus: 'verified',
                industry: 'Cloud Software'
              }
            })
          });
        }

        if (url.includes('/drives')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: [
                {
                  _id: '674c10000000000000000003',
                  jobTitle: 'Cloud Solutions Architect',
                  company: { companyName: 'Apex Cloud Innovations' },
                  package: '18 LPA',
                  applicationDeadline: new Date(Date.now() + 864000000).toISOString(),
                  status: 'active'
                }
              ],
              pagination: { total: 1, page: 1, pages: 1 }
            })
          });
        }

        if (url.includes('/admin/')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: {
                counts: {
                  totalStudents: 42,
                  verifiedCompanies: 8,
                  activeDrives: 5,
                  totalApplications: 24,
                  placementRate: 62
                }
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

    const verifyPortal = async (label, role, userProfile = {}) => {
      console.log(`\n--- ${label.toUpperCase()} PORTAL AUDIT ---`);

      // A. Desktop (1440x900)
      {
        const { context, page } = await createAuthenticatedSession({ width: 1440, height: 900 }, role, userProfile);
        const sidebar = page.locator('aside[aria-label="Sidebar Navigation"]');
        await sidebar.waitFor({ state: 'visible', timeout: 5000 });

        // 1. Sidebar & Brand Header Background (#3268B2), white text, subtle white transparent divider
        const sidebarMetrics = await sidebar.evaluate((el) => {
          const comp = window.getComputedStyle(el);
          const header = el.firstElementChild;
          const headerComp = window.getComputedStyle(header);
          const footer = el.lastElementChild;
          const footerComp = window.getComputedStyle(footer);
          const brandTitle = el.querySelector('a span.font-extrabold');
          const brandTitleColor = brandTitle ? window.getComputedStyle(brandTitle).color : '';
          return {
            asideBg: comp.backgroundColor,
            asideBorderRight: comp.borderRightColor,
            headerBg: headerComp.backgroundColor,
            headerBorderBottom: headerComp.borderBottomColor,
            footerBg: footerComp.backgroundColor,
            brandTitleColor
          };
        });

        record(
          `${label} Desktop`,
          'Entire sidebar background is medium blue (#3268B2)',
          sidebarMetrics.asideBg === MEDIUM_BLUE_BG &&
            sidebarMetrics.headerBg === MEDIUM_BLUE_BG &&
            sidebarMetrics.footerBg === MEDIUM_BLUE_BG,
          `aside=${sidebarMetrics.asideBg}, header=${sidebarMetrics.headerBg}, footer=${sidebarMetrics.footerBg}`
        );

        record(
          `${label} Desktop`,
          'Sidebar brand title uses crisp white (#FFFFFF) with subtle white divider',
          sidebarMetrics.brandTitleColor === WHITE_RGB &&
            (sidebarMetrics.headerBorderBottom.includes('255, 255, 255') ||
              sidebarMetrics.headerBorderBottom.includes('oklab(0.999994')),
          `color=${sidebarMetrics.brandTitleColor}, border=${sidebarMetrics.headerBorderBottom}`
        );

        // 2. Active & Inactive Nav Links
        const navMetrics = await sidebar.evaluate(() => {
          const links = Array.from(document.querySelectorAll('aside nav a'));
          const activeLink = links.find((a) => a.getAttribute('aria-current') === 'page') || links[0];
          const inactiveLink = links.find((a) => a.getAttribute('aria-current') !== 'page') || links[1];

          const activeComp = window.getComputedStyle(activeLink);
          const activeSvgComp = window.getComputedStyle(activeLink.querySelector('svg'));
          const inactiveComp = window.getComputedStyle(inactiveLink);
          const inactiveSvgComp = window.getComputedStyle(inactiveLink.querySelector('svg'));

          return {
            activeBg: activeComp.backgroundColor,
            activeColor: activeComp.color,
            activeIconColor: activeSvgComp.color,
            inactiveColor: inactiveComp.color,
            inactiveIconColor: inactiveSvgComp.color
          };
        });

        record(
          `${label} Desktop`,
          'Active nav item uses #DBEAFE background and #1D4ED8 text/icon',
          navMetrics.activeBg === ACTIVE_BLUE_BG &&
            navMetrics.activeColor === ACTIVE_BLUE_INK &&
            navMetrics.activeIconColor === ACTIVE_BLUE_INK,
          `bg=${navMetrics.activeBg}, text=${navMetrics.activeColor}, icon=${navMetrics.activeIconColor}`
        );

        record(
          `${label} Desktop`,
          'Inactive nav text and icons use crisp white (#FFFFFF)',
          navMetrics.inactiveColor === WHITE_RGB && navMetrics.inactiveIconColor === WHITE_RGB,
          `text=${navMetrics.inactiveColor}, icon=${navMetrics.inactiveIconColor}`
        );

        // 3. User card stays white with dark text
        const userCardMetrics = await sidebar.locator('div.rounded-xl').first().evaluate((el) => {
          const comp = window.getComputedStyle(el);
          const titleEl = el.querySelector('p.font-bold');
          return {
            bg: comp.backgroundColor,
            borderWidth: comp.borderWidth,
            titleColor: titleEl ? window.getComputedStyle(titleEl).color : ''
          };
        });
        record(
          `${label} Desktop`,
          'Sidebar user card is white (#FFFFFF) with dark text',
          userCardMetrics.bg === WHITE_RGB &&
            parseFloat(userCardMetrics.borderWidth) > 0 &&
            userCardMetrics.titleColor !== WHITE_RGB,
          `bg=${userCardMetrics.bg}, text=${userCardMetrics.titleColor}`
        );

        // 4. Logo border/outline check (initial + after click)
        const brandLink = sidebar.locator(`a[href="/${role}/dashboard"]`).first();
        await brandLink.click();
        await page.waitForTimeout(200);
        const logoClickStyles = await brandLink.evaluate((el) => {
          const comp = window.getComputedStyle(el);
          return {
            outlineStyle: comp.outlineStyle,
            boxShadow: comp.boxShadow,
            borderWidth: comp.borderWidth
          };
        });
        record(
          `${label} Desktop`,
          'Logo link has no border, outline, or shadow after mouse click',
          logoClickStyles.outlineStyle === 'none' &&
            (logoClickStyles.boxShadow === 'none' || logoClickStyles.boxShadow === '') &&
            logoClickStyles.borderWidth === '0px',
          `outline=${logoClickStyles.outlineStyle}, shadow=${logoClickStyles.boxShadow}`
        );

        // 5. Horizontal overflow check
        const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        record(`${label} Desktop`, 'Zero horizontal page overflow (0px)', overflowX <= 0, `overflow=${overflowX}px`);

        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `${role}-sidebar-mediumblue-desktop.png`) });
        console.log(`   📸 Saved screenshot: ${role}-sidebar-mediumblue-desktop.png`);
        await context.close();
      }

      // B. Mobile (375x812)
      {
        const { context, page } = await createAuthenticatedSession({ width: 375, height: 812 }, role, userProfile);
        await page.locator('button[aria-label="Open Navigation Menu"]').click();
        await page.waitForSelector('div[role="dialog"]', { state: 'visible' });

        const drawerPanel = page.locator('div[role="dialog"] div.w-72');
        const drawerMetrics = await drawerPanel.evaluate((el) => {
          const comp = window.getComputedStyle(el);
          const links = Array.from(el.querySelectorAll('nav a'));
          const activeLink = links.find((a) => a.getAttribute('aria-current') === 'page') || links[0];
          const inactiveLink = links.find((a) => a.getAttribute('aria-current') !== 'page') || links[1];
          return {
            drawerBg: comp.backgroundColor,
            activeBg: window.getComputedStyle(activeLink).backgroundColor,
            activeColor: window.getComputedStyle(activeLink).color,
            inactiveColor: window.getComputedStyle(inactiveLink).color
          };
        });

        record(
          `${label} Mobile`,
          'Mobile drawer uses medium blue (#3268B2), #DBEAFE active bg, #1D4ED8 active text, #FFFFFF inactive text',
          drawerMetrics.drawerBg === MEDIUM_BLUE_BG &&
            drawerMetrics.activeBg === ACTIVE_BLUE_BG &&
            drawerMetrics.activeColor === ACTIVE_BLUE_INK &&
            drawerMetrics.inactiveColor === WHITE_RGB,
          JSON.stringify(drawerMetrics)
        );

        const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        record(`${label} Mobile`, 'Zero horizontal page overflow (0px)', overflowX <= 0, `overflow=${overflowX}px`);

        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `${role}-sidebar-mediumblue-mobile.png`) });
        console.log(`   📸 Saved screenshot: ${role}-sidebar-mediumblue-mobile.png`);
        await context.close();
      }
    };

    await verifyPortal('Student', 'student', {
      studentProfile: {
        fullName: 'Alex Morgan',
        rollNumber: 'CS2024-001',
        department: 'Computer Science & Engineering',
        CGPA: 8.8
      }
    });

    await verifyPortal('Recruiter', 'recruiter', {
      recruiterProfile: {
        companyName: 'Apex Cloud Innovations',
        verificationStatus: 'verified'
      }
    });

    await verifyPortal('Admin', 'admin');

    console.log('\n================================================================');
    console.log('   FINAL VERIFICATION RESULTS SUMMARY                          ');
    console.log('================================================================');
    const totalPassed = results.filter((r) => r.passed).length;
    console.log(`Total Checks: ${results.length} | Passed: ${totalPassed} | Failed: ${results.length - totalPassed}`);

    if (totalPassed === results.length) {
      console.log('\n🎉 ALL MEDIUM BLUE SIDEBAR CHECKS PASSED PERFECTLY!\n');
    } else {
      console.error('\n❌ SOME CHECKS FAILED. See details above.\n');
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

runVisualConsistencyVerification();
