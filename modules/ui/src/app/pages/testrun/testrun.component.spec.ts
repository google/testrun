/**
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import {
  ComponentFixture,
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';

import { TestrunComponent } from './testrun.component';
import { TestRunService } from '../../services/test-run.service';
import { of } from 'rxjs';
import {
  MOCK_PROGRESS_DATA_CANCELLED,
  MOCK_PROGRESS_DATA_CANCELLING,
  MOCK_PROGRESS_DATA_COMPLIANT,
  MOCK_PROGRESS_DATA_IN_PROGRESS,
  MOCK_PROGRESS_DATA_MONITORING,
  MOCK_PROGRESS_DATA_NOT_STARTED,
  MOCK_PROGRESS_DATA_PROCEED,
  MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE,
  TEST_DATA,
} from '../../mocks/testrun.mock';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Component, Input } from '@angular/core';
import {
  IResult,
  StatusOfTestrun,
  TestrunStatus,
} from '../../model/testrun-status';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { SimpleDialogComponent } from '../../components/simple-dialog/simple-dialog.component';
import { SpinnerComponent } from '../../components/spinner/spinner.component';
import { LoaderService } from '../../services/loader.service';
import { FocusManagerService } from '../../services/focus-manager.service';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { AppState } from '../../store/state';
import {
  selectDevices,
  selectHasConnectionSettings,
  selectHasDevices,
  selectHasRiskProfiles,
  selectIsAllDevicesOutdated,
  selectIsOpenWaitSnackBar,
  selectRiskProfiles,
  selectSystemConfig,
  selectSystemStatus,
  selectTestModules,
} from '../../store/selectors';
import { TestrunStore } from './testrun.store';
import { setIsStopTestrun, setTestrunStatus } from '../../store/actions';
import { By } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NotificationService } from '../../services/notification.service';
import { Profile } from '../../model/profile';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DownloadOptionsComponent } from './components/download-options/download-options.component';
import { TestrunTableComponent } from './components/testrun-table/testrun-table.component';
import { TestrunStatusCardComponent } from './components/testrun-status-card/testrun-status-card.component';
import { TestrunDialogService } from '../../services/testrun-dialog.service';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatTooltipHarness } from '@angular/material/tooltip/testing';

/** Collapses whitespace the way the accessible name computation does. */
function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Text of a subtree as assistive technology reads it: skips `aria-hidden` and
 * CSS-hidden nodes. With `visibleOnly`, it also skips visually hidden text
 * (clipped to 1 x 1 px), so it returns only what sighted users read.
 */
function textOf(node: Node, visibleOnly = false): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? '';
  }
  if (
    !(node instanceof HTMLElement) ||
    node.getAttribute('aria-hidden') === 'true'
  ) {
    return '';
  }
  const { display, visibility } = getComputedStyle(node);
  const { width, height } = node.getBoundingClientRect();
  if (
    display === 'none' ||
    visibility === 'hidden' ||
    (visibleOnly && width <= 1 && height <= 1)
  ) {
    return '';
  }
  return Array.from(node.childNodes, child => textOf(child, visibleOnly)).join(
    ''
  );
}

/** Text of the elements referenced by an `aria-labelledby`/`aria-describedby` value. */
function textOfIdRefs(idRefs: string | null): string {
  return (idRefs ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
    .join(' ');
}

/** Accessible name of a control named by ARIA attributes or its content. */
function accessibleName(element: HTMLElement): string {
  const labelledBy = element.getAttribute('aria-labelledby');
  return normalizeWhitespace(
    labelledBy
      ? textOfIdRefs(labelledBy)
      : element.getAttribute('aria-label') || textOf(element)
  );
}

/** Text label that sighted users see on a control. */
function visibleLabel(element: HTMLElement): string {
  return normalizeWhitespace(textOf(element, true));
}

/** Computed top, right, bottom, and left values of `margin` or `padding`. */
function boxSides(
  style: CSSStyleDeclaration,
  property: 'margin' | 'padding'
): string[] {
  return ['top', 'right', 'bottom', 'left'].map(side =>
    style.getPropertyValue(`${property}-${side}`)
  );
}

/**
 * Focuses `element` as the Tab key does: the CDK `FocusMonitor` reports focus
 * right after a key press as keyboard focus, which shows a `matTooltip`. It
 * does not scroll the window, which other specs read.
 */
function focusWithKeyboard(element: HTMLElement): void {
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
  );
  element.focus({ preventScroll: true });
}

describe('TestrunComponent', () => {
  let component: TestrunComponent;
  let fixture: ComponentFixture<TestrunComponent>;
  let compiled: HTMLElement;
  let store: MockStore<AppState>;

  const testRunServiceMock: jasmine.SpyObj<TestRunService> =
    jasmine.createSpyObj([
      'stopTestrun',
      'getDevices',
      'isOpenStartTestrun$',
      'isTestrunStarted$',
      'fetchSystemStatus',
      'getTestModules',
      'testrunInProgress',
      'getResultClass',
    ]);

  const loaderServiceMock: jasmine.SpyObj<LoaderService> = jasmine.createSpyObj(
    ['setLoading', 'getLoading']
  );

  const notificationServiceMock: jasmine.SpyObj<NotificationService> =
    jasmine.createSpyObj('NotificationService', [
      'dismissWithTimout',
      'dismissSnackBar',
      'openSnackBar',
    ]);

  const testRunDialogServiceMock: jasmine.SpyObj<TestrunDialogService> =
    jasmine.createSpyObj('testRunDialogServiceMock', [
      'openInitiateDialog',
      'handleFocus',
    ]);

  const stateServiceMock: jasmine.SpyObj<FocusManagerService> =
    jasmine.createSpyObj('stateServiceMock', ['focusFirstElementInContainer']);

  describe('Class tests', () => {
    beforeEach(() => {
      // @ts-expect-error data layer should be defined
      window.dataLayer = window.dataLayer || [];
      testRunServiceMock.stopTestrun.and.returnValue(of(true));
      TestBed.configureTestingModule({
        providers: [
          TestrunStore,
          { provide: TestRunService, useValue: testRunServiceMock },
          { provide: FocusManagerService, useValue: stateServiceMock },
          { provide: LoaderService, useValue: loaderServiceMock },
          { provide: NotificationService, useValue: notificationServiceMock },
          { provide: TestrunDialogService, useValue: testRunDialogServiceMock },
          {
            provide: MatDialogRef,
            useValue: {},
          },
          provideMockStore({
            selectors: [
              { selector: selectHasConnectionSettings, value: true },
              { selector: selectHasDevices, value: false },
              { selector: selectIsAllDevicesOutdated, value: false },
              { selector: selectIsOpenWaitSnackBar, value: false },
              { selector: selectHasRiskProfiles, value: false },
              { selector: selectRiskProfiles, value: [] },
              { selector: selectTestModules, value: [] },
              {
                selector: selectSystemStatus,
                value: MOCK_PROGRESS_DATA_IN_PROGRESS,
              },
            ],
          }),
        ],
        imports: [
          TestrunComponent,
          FakeProgressStatusCardComponent,
          FakeProgressTableComponent,
          FakeDownloadOptionsComponent,
          MatButtonModule,
          MatIconModule,
          MatToolbarModule,
          MatDialogModule,
          SpinnerComponent,
          BrowserAnimationsModule,
          MatTooltipModule,
        ],
      })
        .overrideComponent(TestrunComponent, {
          set: {
            providers: [
              { provide: LoaderService, useValue: loaderServiceMock },
            ],
          },
        })
        .overrideComponent(TestrunComponent, {
          remove: {
            imports: [
              TestrunStatusCardComponent,
              TestrunTableComponent,
              DownloadOptionsComponent,
            ],
          },
          add: {
            imports: [
              FakeProgressStatusCardComponent,
              FakeProgressTableComponent,
              FakeDownloadOptionsComponent,
            ],
          },
        })
        .compileComponents();

      testRunServiceMock.fetchSystemStatus.and.returnValue(
        of(MOCK_PROGRESS_DATA_IN_PROGRESS)
      );
      store = TestBed.inject(MockStore);
      fixture = TestBed.createComponent(TestrunComponent);
      spyOn(store, 'dispatch').and.callThrough();
      component = fixture.componentInstance;
    });

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    describe('#stopTestrun', () => {
      it('should update system status to Cancelling', () => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_IN_PROGRESS
        );
        component.stopTestrun();

        expect(store.dispatch).toHaveBeenCalledWith(
          setTestrunStatus({ systemStatus: MOCK_PROGRESS_DATA_CANCELLING })
        );
      });
    });

    it('#openStopTestrunDialog should open delete dialog', () => {
      const stopTestrunSpy = spyOn(component, 'stopTestrun');
      spyOn(component.dialog, 'open').and.returnValue({
        afterClosed: () => of(true),
      } as MatDialogRef<typeof SimpleDialogComponent>);

      component.openStopTestrunDialog();

      expect(stopTestrunSpy).toHaveBeenCalled();
    });
  });

  describe('DOM tests', () => {
    beforeEach(async () => {
      testRunServiceMock.stopTestrun.and.returnValue(of(true));
      testRunServiceMock.testrunInProgress.and.returnValue(false);
      // @ts-expect-error data layer should be defined
      window.dataLayer = window.dataLayer || [];

      await TestBed.configureTestingModule({
        providers: [
          TestrunStore,
          { provide: TestRunService, useValue: testRunServiceMock },
          { provide: FocusManagerService, useValue: stateServiceMock },
          { provide: LoaderService, useValue: loaderServiceMock },
          { provide: NotificationService, useValue: notificationServiceMock },
          { provide: TestrunDialogService, useValue: testRunDialogServiceMock },
          {
            provide: MatDialogRef,
            useValue: {},
          },
          provideMockStore({
            selectors: [
              { selector: selectDevices, value: [] },
              { selector: selectHasConnectionSettings, value: true },
              { selector: selectHasDevices, value: false },
              { selector: selectIsAllDevicesOutdated, value: false },
              { selector: selectIsOpenWaitSnackBar, value: false },
              { selector: selectHasRiskProfiles, value: false },
              { selector: selectRiskProfiles, value: [] },
              { selector: selectTestModules, value: [] },
              {
                selector: selectSystemStatus,
                value: MOCK_PROGRESS_DATA_IN_PROGRESS,
              },
            ],
          }),
        ],
        imports: [
          TestrunComponent,
          FakeProgressStatusCardComponent,
          FakeProgressTableComponent,
          FakeDownloadOptionsComponent,
          MatButtonModule,
          MatIconModule,
          MatToolbarModule,
          MatDialogModule,
          SpinnerComponent,
          BrowserAnimationsModule,
          MatTooltipModule,
        ],
      })
        .overrideComponent(TestrunComponent, {
          set: {
            providers: [
              { provide: LoaderService, useValue: loaderServiceMock },
            ],
          },
        })
        .overrideComponent(TestrunComponent, {
          remove: {
            imports: [
              TestrunStatusCardComponent,
              TestrunTableComponent,
              DownloadOptionsComponent,
            ],
          },
          add: {
            imports: [
              FakeProgressStatusCardComponent,
              FakeProgressTableComponent,
              FakeDownloadOptionsComponent,
            ],
          },
        })
        .compileComponents();

      store = TestBed.inject(MockStore);
      fixture = TestBed.createComponent(TestrunComponent);
      compiled = fixture.nativeElement as HTMLElement;
      testRunServiceMock.fetchSystemStatus.and.returnValue(
        of(MOCK_PROGRESS_DATA_IN_PROGRESS)
      );
      spyOn(store, 'dispatch').and.callThrough();
      component = fixture.componentInstance;
    });

    describe('with not devices$ data', () => {
      beforeEach(() => {
        store.overrideSelector(selectSystemStatus, null);
        store.overrideSelector(selectHasDevices, false);
        fixture.detectChanges();
      });

      it('should have disabled "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn.disabled).toBeTrue();
      });
    });

    describe('with all devices outdated', () => {
      beforeEach(() => {
        store.overrideSelector(selectSystemStatus, null);
        store.overrideSelector(selectHasDevices, true);
        store.overrideSelector(selectIsAllDevicesOutdated, true);
        fixture.detectChanges();
      });

      it('should have disabled "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn.disabled).toBeTrue();
      });
    });

    describe('with devices but no network interfaces selected (WCAG 3.2.4 Consistent Identification)', () => {
      /** Queried on demand, so assertions never hold a stale element. */
      const startButton = () =>
        compiled.querySelector('.start-button') as HTMLButtonElement;

      beforeEach(() => {
        store.overrideSelector(selectSystemStatus, null);
        store.overrideSelector(selectHasDevices, true);
        store.overrideSelector(selectHasConnectionSettings, false);
        fixture.detectChanges();
      });

      it('should disable "Start Testing" like the sidebar "Start Testing" item', () => {
        expect(startButton().disabled).toBeTrue();
      });

      it('should not open the "Start new Testrun" dialog when activated', () => {
        testRunDialogServiceMock.openInitiateDialog.calls.reset();
        testRunDialogServiceMock.openInitiateDialog.and.returnValue(
          of(MOCK_PROGRESS_DATA_IN_PROGRESS)
        );

        startButton().click();

        expect(
          testRunDialogServiceMock.openInitiateDialog
        ).not.toHaveBeenCalled();
      });

      it('should keep "Start Testing" disabled until the network settings load', () => {
        store.overrideSelector(selectHasConnectionSettings, null);
        store.refreshState();
        fixture.detectChanges();

        expect(startButton().disabled).toBeTrue();
      });

      it('should enable "Start Testing" once the network interfaces are selected', () => {
        expect(startButton().disabled).toBeTrue();

        store.overrideSelector(selectHasConnectionSettings, true);
        store.refreshState();
        fixture.detectChanges();

        expect(startButton().disabled).toBeFalse();
      });
    });

    describe('with not systemStatus$ data', () => {
      beforeEach(() => {
        store.overrideSelector(selectSystemStatus, null);
        store.overrideSelector(selectHasDevices, true);
        fixture.detectChanges();
      });

      it('should have empty state content', () => {
        const emptyContentEl = compiled.querySelector(
          '.progress-content-empty'
        );
        const toolbarEl = compiled.querySelector('.progress-toolbar');

        expect(emptyContentEl).not.toBeNull();
        expect(toolbarEl).toBeNull();
      });

      it('should have enabled "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn.disabled).toBeFalse();
      });

      it('should open initiate test run modal when start button clicked', fakeAsync(() => {
        testRunDialogServiceMock.openInitiateDialog.and.returnValue(
          of(MOCK_PROGRESS_DATA_IN_PROGRESS)
        );

        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;
        startBtn.click();

        expect(testRunDialogServiceMock.openInitiateDialog).toHaveBeenCalled();

        tick(1000);

        expect(testRunDialogServiceMock.handleFocus).toHaveBeenCalled();

        testRunDialogServiceMock.openInitiateDialog.calls.reset();
      }));

      describe('"Start Testing" button (WCAG 2.5.3 Label in Name)', () => {
        let startBtn: HTMLButtonElement;

        beforeEach(() => {
          startBtn = compiled.querySelector(
            '.start-button'
          ) as HTMLButtonElement;
        });

        it('should be named by its visible text', () => {
          expect(visibleLabel(startBtn)).toBe('Start Testing');
          expect(accessibleName(startBtn)).toBe('Start Testing');
          expect(startBtn.hasAttribute('aria-label'))
            .withContext('an aria-label overrides the visible text')
            .toBeFalse();
          expect(
            startBtn.querySelector('mat-icon')?.getAttribute('aria-hidden')
          ).toBe('true');
        });

        it('should announce that it opens a dialog', () => {
          expect(startBtn.getAttribute('aria-haspopup')).toBe('dialog');
        });

        it('should be described by the visible instructions', () => {
          const instructions = compiled.querySelector(
            '.empty-content-info'
          ) as HTMLElement;
          const describedBy = startBtn.getAttribute('aria-describedby');

          expect(textOfIdRefs(describedBy)).toBe(
            'Click the button below to configure your testing task'
          );
          expect(document.getElementById(describedBy ?? ''))
            .withContext('the description is the visible instructions text')
            .toBe(instructions);
        });
      });
    });

    describe('with available systemStatus$ data, status "In Progress"', () => {
      beforeEach(() => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_IN_PROGRESS
        );
        testRunServiceMock.testrunInProgress.and.returnValue(true);
        store.overrideSelector(selectHasDevices, true);
        fixture.detectChanges();
      });

      it('should have spinner', () => {
        const spinner = compiled.querySelector('app-spinner');

        expect(spinner).toBeTruthy();
      });

      it('should have toolbar content', () => {
        const emptyContentEl = compiled.querySelector(
          '.progress-content-empty'
        );
        const toolbarEl = compiled.querySelector('.progress-toolbar');

        expect(toolbarEl).not.toBeNull();
        expect(emptyContentEl).toBeNull();
      });

      it('should have "Stop" button', () => {
        const stopBtn = compiled.querySelector('.stop-button');

        expect(stopBtn).not.toBeNull();
      });

      it('should call stopTestrun on click "Stop" button', () => {
        const openDialogSpy = spyOn(component, 'openStopTestrunDialog');
        const stopBtn = compiled.querySelector(
          '.stop-button'
        ) as HTMLButtonElement;

        stopBtn.click();

        expect(openDialogSpy).toHaveBeenCalled();
      });

      it('should not have "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn).toBeNull();
      });

      it('should not have "Download" options', () => {
        const downloadComp = compiled.querySelector('app-download-options');

        expect(downloadComp).toBeNull();
      });

      it('should have tags', () => {
        const tags = fixture.nativeElement.querySelector(
          '.toolbar-tag-container'
        ) as HTMLElement;

        expect(tags).toBeTruthy();
        expect(window.getComputedStyle(tags).position).not.toBe('absolute');
      });

      describe('tags (WCAG 2.4.3, 4.1.2)', () => {
        const VSA_EXPLANATION =
          'Device qualification requires Vendor Security Assessment';
        let loader: HarnessLoader;

        /** The tag that reads `text`. */
        const getTag = (text: string): HTMLElement =>
          Array.from(
            compiled.querySelectorAll<HTMLElement>('.toolbar-tag')
          ).find(tag => tag.textContent?.trim() === text) as HTMLElement;

        beforeEach(async () => {
          loader = TestbedHarnessEnvironment.loader(fixture);
          // `MatTooltip` sets `aria-describedby` after the next render.
          await fixture.whenStable();
        });

        it('should expose the VSA tag as a note, not as a generic element with a prohibited aria-label', () => {
          const tag = getTag('VSA');

          expect(tag.getAttribute('role')).toBe('note');
          expect(tag.hasAttribute('aria-label'))
            .withContext(
              'aria-label is prohibited on generic elements and repeats "VSA"'
            )
            .toBeFalse();
          // Screen readers read the tag once, from its visible text.
          expect(visibleLabel(tag)).toBe('VSA');
        });

        it('should keep the VSA tag in the Tab order to show its explanation on keyboard focus', async () => {
          const tag = getTag('VSA');
          const tooltip = await loader.getHarness(
            MatTooltipHarness.with({ selector: '.toolbar-tag' })
          );

          focusWithKeyboard(tag);

          expect(tag.tabIndex).toBe(0);
          expect(tag.getAttribute('role'))
            .withContext('an element in the Tab order needs a valid role')
            .toBe('note');
          expect(await tooltip.isOpen())
            .withContext(
              JSON.stringify({
                hasFocus: document.hasFocus(),
                activeText: document.activeElement?.textContent?.trim(),
              })
            )
            .toBeTrue();
          expect(await tooltip.getTooltipText()).toBe(VSA_EXPLANATION);
          expect(textOfIdRefs(tag.getAttribute('aria-describedby'))).toBe(
            VSA_EXPLANATION
          );
        });

        it('should show the other tags as plain text, out of the Tab order and without a tooltip that repeats them', async () => {
          const tooltips = await loader.getAllHarnesses(
            MatTooltipHarness.with({ selector: '.toolbar-tag' })
          );

          expect(tooltips.length)
            .withContext('only the VSA tag has a tooltip')
            .toBe(1);
          ['Other tag', 'And one more'].forEach(text => {
            const tag = getTag(text);

            expect(tag.tabIndex).withContext(text).toBe(-1);
            expect(tag.hasAttribute('role')).withContext(text).toBeFalse();
            expect(tag.hasAttribute('aria-label'))
              .withContext(text)
              .toBeFalse();
            // A description would repeat the tag text.
            expect(tag.hasAttribute('aria-describedby'))
              .withContext(text)
              .toBeFalse();
          });
        });
      });

      it('should enable horizontal scrolling on progress-table at narrow viewports', () => {
        const progressTable = compiled.querySelector(
          'section.progress-table'
        ) as HTMLElement;

        expect(progressTable).not.toBeNull();
        expect(window.getComputedStyle(progressTable).overflowX).toBe('auto');
      });

      describe('"Stop" button (WCAG 2.5.3 Label in Name)', () => {
        let stopBtn: HTMLButtonElement;

        beforeEach(() => {
          stopBtn = compiled.querySelector('.stop-button') as HTMLButtonElement;
        });

        it('should be named by its visible text', () => {
          expect(visibleLabel(stopBtn)).toBe('Stop');
          expect(accessibleName(stopBtn)).toBe('Stop');
          expect(stopBtn.hasAttribute('aria-label'))
            .withContext('an aria-label overrides the visible text')
            .toBeFalse();
          expect(
            stopBtn.querySelector('mat-icon')?.getAttribute('aria-hidden')
          ).toBe('true');
        });

        it('should announce that it opens a confirmation dialog', () => {
          expect(stopBtn.getAttribute('aria-haspopup')).toBe('dialog');
        });
      });

      describe('"Stop Testrun?" dialog (WCAG 1.3.1, 2.4.6, 4.1.2)', () => {
        const WARNING =
          'Testrun will be stopped without any track records and report generation.';

        afterEach(() => {
          // Closes as Cancel does, so Testrun keeps running.
          component.dialog.closeAll();
        });

        /** Activates "Stop" and returns the `role="dialog"` element it opens. */
        async function openStopTestrunDialog(): Promise<HTMLElement> {
          (compiled.querySelector('.stop-button') as HTMLButtonElement).click();
          // The click runs in the Angular zone, which renders the dialog in the
          // CDK overlay; `mat-dialog-title` then registers its id in a microtask.
          await fixture.whenStable();
          return document.querySelector(
            '.stop-testrun mat-dialog-container'
          ) as HTMLElement;
        }

        it('should mark the dialog as modal', async () => {
          const dialog = await openStopTestrunDialog();

          expect(dialog.getAttribute('role')).toBe('dialog');
          expect(dialog.getAttribute('aria-modal')).toBe('true');
        });

        it('should name the dialog by its visible "Stop Testrun?" heading', async () => {
          const dialog = await openStopTestrunDialog();
          const heading = dialog.querySelector(
            'h2.simple-dialog-title'
          ) as HTMLElement;

          expect(textOfIdRefs(dialog.getAttribute('aria-labelledby'))).toBe(
            'Stop Testrun?'
          );
          expect(dialog.getAttribute('aria-labelledby')).toBe(heading?.id);
          // A static name would override the visible heading.
          expect(dialog.hasAttribute('aria-label')).toBeFalse();
          expect(
            dialog.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')
              .length
          ).toBe(1);
        });

        it('should describe the dialog by its warning', async () => {
          const dialog = await openStopTestrunDialog();
          const descriptionId = dialog.getAttribute('aria-describedby');

          expect(textOfIdRefs(descriptionId)).toBe(WARNING);
          // The id is unique and belongs to the warning inside this dialog.
          expect(
            document.querySelectorAll(`[id="${descriptionId}"]`).length
          ).toBe(1);
          expect(dialog.querySelector(`[id="${descriptionId}"]`)).toBe(
            dialog.querySelector('.simple-dialog-content')
          );
        });

        it('should keep the title look', async () => {
          const dialog = await openStopTestrunDialog();
          const title = dialog.querySelector(
            '.simple-dialog-title'
          ) as HTMLElement;
          const style = getComputedStyle(title);

          // No margin, padding, or 40px line strut from the Material title.
          expect(boxSides(style, 'margin')).toEqual([
            '0px',
            '0px',
            '0px',
            '0px',
          ]);
          expect(boxSides(style, 'padding')).toEqual([
            '0px',
            '0px',
            '0px',
            '0px',
          ]);
          expect(title.offsetHeight).toBe(32);
          // The headline-small typography, not the Material title one.
          expect(style.fontSize).toBe('24px');
          expect(style.lineHeight).toBe('32px');
          expect(style.fontWeight).toBe('400');
          expect(style.fontFamily).toBe('"Google Sans", sans-serif');
          expect(style.letterSpacing).toBe('normal');
          expect(style.textAlign).toBe('center');
        });
      });
    });

    describe('with available systemStatus$ data, as Completed', () => {
      beforeEach(() => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_COMPLIANT
        );
        store.overrideSelector(selectHasDevices, true);
        store.refreshState();
        fixture.detectChanges();
      });

      it('should not have "Stop" button', () => {
        const stopBtn = compiled.querySelector('.stop-button');

        expect(stopBtn).toBeNull();
      });

      it('should not have "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn).toBeNull();
      });

      it('should have "Download" options', () => {
        const downloadOptionsComp = compiled.querySelector(
          'app-download-options'
        );

        expect(downloadOptionsComp).not.toBeNull();
      });
    });

    describe('with available systemStatus$ data, as Cancelled', () => {
      beforeEach(() => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_CANCELLED
        );
        store.overrideSelector(selectHasDevices, true);
        fixture.detectChanges();
      });

      it('should not have "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn).toBeNull();
      });

      it('should not have "Download" options', () => {
        const downloadComp = compiled.querySelector('app-download-options');

        expect(downloadComp).toBeNull();
      });
    });

    describe('with available systemStatus$ data, as Waiting for Device', () => {
      beforeEach(() => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE
        );
        testRunServiceMock.testrunInProgress.and.returnValue(true);
        store.overrideSelector(selectHasDevices, true);
        fixture.detectChanges();
      });

      it('should not have "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn).toBeNull();
      });

      it('should have "Stop" button', () => {
        const stopBtn = compiled.querySelector('.stop-button');

        expect(stopBtn).not.toBeNull();
      });
    });

    describe('with available systemStatus$ data, as Cancelling', () => {
      beforeEach(() => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_CANCELLING
        );
        store.overrideSelector(selectHasDevices, true);
        fixture.detectChanges();
      });

      it('should not have "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn).toBeNull();
      });
    });

    describe('test results table', () => {
      // Testrun stops the running tests while it is cancelling or stopping.
      const STOPPING: TestrunStatus = {
        ...MOCK_PROGRESS_DATA_CANCELLING,
        status: StatusOfTestrun.Stopping,
      };

      /** Whether the page tells the table that tests are still running. */
      const getTestsRunning = (): boolean =>
        (
          fixture.debugElement.query(By.directive(FakeProgressTableComponent))
            .componentInstance as FakeProgressTableComponent
        ).testsRunning;

      (
        [
          [MOCK_PROGRESS_DATA_IN_PROGRESS, true],
          [MOCK_PROGRESS_DATA_CANCELLING, true],
          [STOPPING, true],
          [MOCK_PROGRESS_DATA_CANCELLED, false],
          [MOCK_PROGRESS_DATA_COMPLIANT, false],
          [MOCK_PROGRESS_DATA_PROCEED, false],
        ] as const
      ).forEach(([systemStatus, testsRunning]) => {
        it(`should tell the table that tests are ${testsRunning ? 'still' : 'no longer'} running while "${systemStatus.status}"`, () => {
          testRunServiceMock.testrunInProgress.and.returnValue(
            systemStatus.status === StatusOfTestrun.InProgress
          );
          store.overrideSelector(selectSystemStatus, systemStatus);
          store.overrideSelector(selectHasDevices, true);
          fixture.detectChanges();

          expect(getTestsRunning()).toBe(testsRunning);
        });
      });
    });

    describe('stopping Testrun from the "Stop Testrun?" dialog (WCAG 2.4.3, 3.2.2)', () => {
      const focusManager = new FocusManagerService();
      let sidebarActionsButton: HTMLButtonElement;

      beforeEach(() => {
        // The sidebar "+" Actions button, where focus used to jump 2 seconds
        // after Testrun was stopped.
        const sidebarMenu = document.createElement('app-side-button-menu');
        sidebarActionsButton = document.createElement('button');
        sidebarActionsButton.className = 'side-add-button';
        sidebarActionsButton.setAttribute(
          'aria-label',
          'Start testing or create a device or risk profile'
        );
        sidebarMenu.appendChild(sidebarActionsButton);
        document.body.appendChild(sidebarMenu);
        // Moves focus for real, as the app does.
        stateServiceMock.focusFirstElementInContainer.and.callFake(container =>
          focusManager.focusFirstElementInContainer(container)
        );
        notificationServiceMock.dismissSnackBar.calls.reset();
      });

      afterEach(() => {
        component.dialog.closeAll();
        sidebarActionsButton.parentElement?.remove();
        stateServiceMock.focusFirstElementInContainer.and.stub();
      });

      /** The page heading, which names the device under test. */
      const heading = () =>
        compiled.querySelector('h2.progress-title') as HTMLElement;
      const stopButton = () =>
        compiled.querySelector<HTMLButtonElement>('.stop-button');

      /**
       * Opens "Stop Testrun?" with the "Stop" button and closes it with its
       * "Stop" or "Cancel" button or with Escape. On close, the dialog returns
       * focus to the "Stop" button.
       */
      function closeStopTestrunDialogWith(
        action: 'Stop' | 'Cancel' | 'Escape'
      ): void {
        stopButton()?.focus();
        stopButton()?.click();
        tick(500); // The opening animation, then the title announcement.
        const dialog = document.querySelector(
          '.stop-testrun mat-dialog-container'
        ) as HTMLElement;
        if (action === 'Escape') {
          dialog.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Escape',
              code: 'Escape',
              bubbles: true,
            })
          );
        } else {
          (
            dialog.querySelector(
              action === 'Stop' ? '.confirm-button' : '.cancel-button'
            ) as HTMLButtonElement
          ).click();
        }
        tick(500); // The closing animation.
      }

      /** Renders the status that stopping Testrun sets in the store. */
      function renderCancellingStatus(): void {
        testRunServiceMock.testrunInProgress.and.returnValue(false);
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_CANCELLING
        );
        store.refreshState();
        fixture.detectChanges();
      }

      [
        MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE,
        MOCK_PROGRESS_DATA_IN_PROGRESS,
      ].forEach(systemStatus => {
        describe(`while "${systemStatus.status}"`, () => {
          beforeEach(() => {
            testRunServiceMock.testrunInProgress.and.returnValue(true);
            store.overrideSelector(selectSystemStatus, systemStatus);
            store.overrideSelector(selectHasDevices, true);
            fixture.detectChanges();
          });

          it('should move focus at once to the page heading, not 2 seconds later to the sidebar, when "Stop" is confirmed', fakeAsync(() => {
            closeStopTestrunDialogWith('Stop');
            renderCancellingStatus();

            expect(stopButton())
              .withContext('"Stop" is removed while cancelling')
              .toBeNull();
            expect(heading().textContent?.trim()).toBe(
              'Delta 03-DIN-CPU 1.2.2'
            );
            expect(document.activeElement)
              .withContext('at once')
              .toBe(heading());
            tick(2000);
            expect(document.activeElement)
              .withContext('2 seconds later')
              .toBe(heading());
            expect(document.activeElement).not.toBe(sidebarActionsButton);
          }));

          it('should dismiss the "taking longer than expected" snack bar when "Stop" is confirmed', fakeAsync(() => {
            closeStopTestrunDialogWith('Stop');

            expect(
              notificationServiceMock.dismissSnackBar
            ).toHaveBeenCalledOnceWith();
          }));

          (['Cancel', 'Escape'] as const).forEach(action => {
            it(`should return focus to "Stop" and keep Testrun running when closed with ${action}`, fakeAsync(() => {
              closeStopTestrunDialogWith(action);
              tick(2000);

              expect(document.activeElement).toBe(stopButton());
              expect(store.dispatch).not.toHaveBeenCalledWith(
                setIsStopTestrun()
              );
              expect(
                notificationServiceMock.dismissSnackBar
              ).not.toHaveBeenCalled();
            }));
          });
        });
      });
    });

    describe('with available systemStatus$ data, as Monitoring', () => {
      beforeEach(() => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_MONITORING
        );
        testRunServiceMock.testrunInProgress.and.returnValue(true);
        store.overrideSelector(selectHasDevices, true);
        fixture.detectChanges();
      });

      it('should not have "Start" button', () => {
        const startBtn = compiled.querySelector(
          '.start-button'
        ) as HTMLButtonElement;

        expect(startBtn).toBeNull();
      });

      it('should have "Stop" button', () => {
        const stopBtn = compiled.querySelector('.stop-button');

        expect(stopBtn).not.toBeNull();
      });
    });

    describe('with available systemStatus$ data, when Testrun not started on Idle status', () => {
      beforeEach(() => {
        store.overrideSelector(
          selectSystemStatus,
          MOCK_PROGRESS_DATA_NOT_STARTED
        );
        store.overrideSelector(selectHasDevices, true);
        fixture.detectChanges();
      });

      it('should have empty state content', () => {
        const emptyContentEl = compiled.querySelector(
          '.progress-content-empty'
        );
        const toolbarEl = compiled.querySelector('.progress-toolbar');

        expect(emptyContentEl).not.toBeNull();
        expect(toolbarEl).toBeNull();
      });
    });
  });

  describe('Zoom & reflow at 200% zoom (640x480)', () => {
    const proceedStatusWithTableData: TestrunStatus = {
      ...MOCK_PROGRESS_DATA_PROCEED,
      tests: TEST_DATA,
    };

    beforeEach(async () => {
      testRunServiceMock.stopTestrun.and.returnValue(of(true));
      testRunServiceMock.testrunInProgress.and.returnValue(false);
      testRunServiceMock.getResultClass.and.returnValue({
        green: true,
        red: false,
        blue: false,
        cyan: false,
        grey: false,
      });
      // @ts-expect-error data layer should be defined
      window.dataLayer = window.dataLayer || [];

      await TestBed.configureTestingModule({
        providers: [
          TestrunStore,
          { provide: TestRunService, useValue: testRunServiceMock },
          { provide: FocusManagerService, useValue: stateServiceMock },
          { provide: LoaderService, useValue: loaderServiceMock },
          { provide: NotificationService, useValue: notificationServiceMock },
          { provide: TestrunDialogService, useValue: testRunDialogServiceMock },
          {
            provide: MatDialogRef,
            useValue: {},
          },
          provideMockStore({
            selectors: [
              { selector: selectDevices, value: [] },
              { selector: selectHasConnectionSettings, value: true },
              { selector: selectHasDevices, value: true },
              { selector: selectIsAllDevicesOutdated, value: false },
              { selector: selectIsOpenWaitSnackBar, value: false },
              { selector: selectHasRiskProfiles, value: false },
              { selector: selectRiskProfiles, value: [] },
              { selector: selectTestModules, value: [] },
              { selector: selectSystemConfig, value: { network: {} } },
              {
                selector: selectSystemStatus,
                value: proceedStatusWithTableData,
              },
            ],
          }),
        ],
        imports: [
          TestrunComponent,
          TestrunStatusCardComponent,
          TestrunTableComponent,
          FakeDownloadOptionsComponent,
          MatButtonModule,
          MatIconModule,
          MatToolbarModule,
          MatDialogModule,
          SpinnerComponent,
          BrowserAnimationsModule,
          MatTooltipModule,
        ],
      })
        .overrideComponent(TestrunComponent, {
          set: {
            providers: [
              { provide: LoaderService, useValue: loaderServiceMock },
            ],
          },
        })
        .overrideComponent(TestrunComponent, {
          remove: {
            imports: [DownloadOptionsComponent],
          },
          add: {
            imports: [FakeDownloadOptionsComponent],
          },
        })
        .compileComponents();

      store = TestBed.inject(MockStore);
      fixture = TestBed.createComponent(TestrunComponent);
      compiled = fixture.nativeElement as HTMLElement;
      compiled.style.width = '543px';
      compiled.style.boxSizing = 'border-box';
      testRunServiceMock.fetchSystemStatus.and.returnValue(
        of(proceedStatusWithTableData)
      );
      fixture.detectChanges();
    });

    it('should not clip status card or VSA tag and should keep Name and Description columns readable inside 543px #main', () => {
      const hostRect = compiled.getBoundingClientRect();
      const toolbarEl = compiled.querySelector(
        '.progress-toolbar'
      ) as HTMLElement;
      const toolbarRect = toolbarEl.getBoundingClientRect();
      const firstTagEl = compiled.querySelector('.toolbar-tag') as HTMLElement;
      const tagRect = firstTagEl.getBoundingClientRect();
      const progressCardEl = compiled.querySelector(
        'app-testrun-status-card .progress-card'
      ) as HTMLElement;
      const cardRect = progressCardEl.getBoundingClientRect();
      const progressTableSection = compiled.querySelector(
        'section.progress-table'
      ) as HTMLElement;
      const matTableEl = compiled.querySelector(
        'app-testrun-table mat-table'
      ) as HTMLElement;
      const nameCell = compiled.querySelector(
        'app-testrun-table mat-cell.mat-column-name'
      ) as HTMLElement;
      const descriptionCell = compiled.querySelector(
        'app-testrun-table mat-cell.mat-column-description'
      ) as HTMLElement;
      const firstRow = compiled.querySelector(
        'app-testrun-table mat-row'
      ) as HTMLElement;

      // 1. Status card and VSA tag fit within #main (543px) on both left and right edges
      expect(cardRect.left).toBeGreaterThanOrEqual(hostRect.left);
      expect(cardRect.right).toBeLessThanOrEqual(hostRect.right);
      expect(tagRect.left).toBeGreaterThanOrEqual(toolbarRect.left);
      expect(tagRect.right).toBeLessThanOrEqual(toolbarRect.right);

      // 2. Table scrolls horizontally inside section.progress-table and preserves readable Name & Description widths
      expect(window.getComputedStyle(progressTableSection).overflowX).toBe(
        'auto'
      );
      expect(matTableEl.getBoundingClientRect().width).toBeGreaterThanOrEqual(
        640
      );
      expect(nameCell.getBoundingClientRect().width).toBeGreaterThanOrEqual(
        150
      );
      expect(
        descriptionCell.getBoundingClientRect().width
      ).toBeGreaterThanOrEqual(180);
      expect(firstRow.getBoundingClientRect().height).toBeLessThan(150);
    });
  });
});

@Component({
  selector: 'app-testrun-status-card',
  template: '<div></div>',
})
class FakeProgressStatusCardComponent {
  @Input() systemStatus!: TestrunStatus;
}

@Component({
  selector: 'app-testrun-table',
  template: '<div></div>',
})
class FakeProgressTableComponent {
  @Input() dataSource!: IResult[] | undefined;
  @Input() testsRunning!: boolean;
  @Input() stepsToResolveCount!: number;
}

@Component({
  selector: 'app-download-options',
  template: '<div></div>',
})
class FakeDownloadOptionsComponent {
  @Input() data!: TestrunStatus;
  @Input() profiles!: Profile[];
}
