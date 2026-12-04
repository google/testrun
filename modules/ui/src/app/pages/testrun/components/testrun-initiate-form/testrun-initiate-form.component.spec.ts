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

import { TestrunInitiateFormComponent } from './testrun-initiate-form.component';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { TestRunService } from '../../../../services/test-run.service';
import { TestRunMqttService } from '../../../../services/test-run-mqtt.service';
import { MqttErrorDialogService } from '../../../../services/mqtt-error-dialog.service';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';
import { Device, DeviceStatus, TestingType } from '../../../../model/device';
import { DeviceItemComponent } from '../../../../components/device-item/device-item.component';
import { ReactiveFormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { DeviceTestsComponent } from '../../../../components/device-tests/device-tests.component';
import { device, MOCK_TEST_MODULES } from '../../../../mocks/device.mock';
import { of, throwError, TimeoutError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE } from '../../../../mocks/testrun.mock';
import { SpinnerComponent } from '../../../../components/spinner/spinner.component';
import { provideMockStore } from '@ngrx/store/testing';
import { selectDevices } from '../../../../store/selectors';
import { MatIconTestingModule } from '@angular/material/icon/testing';

/** Markup of descendants rendered with a different font weight than `element`, e.g. bold emphasis. */
function descendantsWithDifferentFontWeight(element: Element): string[] {
  const fontWeight = getComputedStyle(element).fontWeight;
  return Array.from(element.querySelectorAll('*'))
    .filter(child => getComputedStyle(child).fontWeight !== fontWeight)
    .map(child => child.outerHTML);
}

/** Text of the elements referenced by an `aria-labelledby`/`aria-describedby` value. */
function textOfIdRefs(idRefs: string | null): string {
  return (idRefs ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
    .join(' ');
}

describe('ProgressInitiateFormComponent', () => {
  let component: TestrunInitiateFormComponent;
  let fixture: ComponentFixture<TestrunInitiateFormComponent>;
  let compiled: HTMLElement;

  const testRunMqttServiceMock = jasmine.createSpyObj(['isConnected']);
  const mqttErrorDialogServiceMock = jasmine.createSpyObj(['open']);
  const testRunServiceMock = jasmine.createSpyObj([
    'getDevices',
    'fetchDevices',
    'startTestrun',
    'systemStatus$',
    'getSystemStatus',
    'fetchVersion',
  ]);
  testRunServiceMock.getDevices.and.returnValue(
    new BehaviorSubject<Device[] | null>([device, device])
  );
  testRunMqttServiceMock.isConnected.and.returnValue(true);
  testRunServiceMock.startTestrun.and.returnValue(of(true));
  testRunServiceMock.systemStatus$ = of(MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: TestRunService, useValue: testRunServiceMock },
        { provide: TestRunMqttService, useValue: testRunMqttServiceMock },
        {
          provide: MqttErrorDialogService,
          useValue: mqttErrorDialogServiceMock,
        },
        {
          provide: MatDialogRef,
          useValue: {
            keydownEvents: () => of(new KeyboardEvent('keydown', { code: '' })),
            close: () => ({}),
          },
        },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { testModules: MOCK_TEST_MODULES },
        },
        provideMockStore({
          selectors: [{ selector: selectDevices, value: [device, device] }],
        }),
      ],
      imports: [
        TestrunInitiateFormComponent,
        MatDialogModule,
        DeviceItemComponent,
        ReactiveFormsModule,
        MatInputModule,
        BrowserAnimationsModule,
        DeviceTestsComponent,
        SpinnerComponent,
        MatIconTestingModule,
      ],
    });
    fixture = TestBed.createComponent(TestrunInitiateFormComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => {
    testRunServiceMock.getSystemStatus.calls.reset();
    testRunServiceMock.startTestrun.calls.reset();
    testRunServiceMock.fetchVersion.calls.reset();
    mqttErrorDialogServiceMock.open.calls.reset();
    testRunMqttServiceMock.isConnected.and.returnValue(true);
    testRunServiceMock.startTestrun.and.returnValue(of(true));
  });

  describe('Class tests', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should close dialog', () => {
      spyOn(component.dialogRef, 'close');
      component.cancel(null);

      expect(component.dialogRef.close).toHaveBeenCalledWith(null);
    });

    it('should set devices$ value', () => {
      component.ngOnInit();

      component.devices$.subscribe(res => {
        expect(res).toEqual([device, device]);
      });
    });

    it('should update selectedDevice on deviceSelected', () => {
      const newDevice = Object.assign({}, device, { manufacturer: 'Gamma' });
      component.deviceSelected(newDevice);

      expect(component.selectedDevice).toEqual(newDevice);
    });

    it('should reset selectedDevice and firmware on changeDevice', () => {
      component.changeDevice();

      expect(component.selectedDevice).toEqual(null);
      expect(component.firmware.value).toEqual('');
    });

    describe('#startNewTestRun', () => {
      it('should add required error if firmware is empty', () => {
        component.firmware.setValue('');
        component.startTestRun();

        expect(component.firmware.errors).toBeTruthy();
        expect(
          component.firmware.errors
            ? component.firmware.errors['required']
            : false
        ).toEqual(true);
      });

      it('should have "invalid_format" error when field does not meet validation rules', () => {
        component.selectedDevice = device;
        fixture.detectChanges();
        [
          'very long value very long value very long value very long value very long value very long value very long value',
          '!as&@3$',
        ].forEach(value => {
          const firmware: HTMLInputElement = compiled.querySelector(
            '.firmware-input'
          ) as HTMLInputElement;
          firmware.value = value;
          firmware.dispatchEvent(new Event('input'));
          component.firmware.markAsTouched();
          fixture.detectChanges();

          const firmwareError = compiled.querySelector('mat-error')?.innerHTML;
          const error = component.firmware.hasError('invalid_format');

          expect(error).toBeTruthy();
          expect(firmwareError).toContain(
            'The firmware value must be a maximum of 64 characters. Only letters, numbers, and accented letters are permitted.'
          );
        });
      });

      it('should not start if no test selected', () => {
        component.firmware.setValue('firmware');
        component.selectedDevice = device;
        fixture.detectChanges();
        component.test_modules.setValue([false, false]);

        component.startTestRun();
        fixture.detectChanges();

        const error = compiled.querySelector('mat-error');
        expect(error?.innerHTML).toContain(
          'At least one test has to be selected to start test run.'
        );
      });

      describe('when selectedDevice is present and firmware is filled', () => {
        beforeEach(() => {
          component.firmware.setValue('firmware');
          component.selectedDevice = device;
          fixture.detectChanges();
          component.test_modules.setValue([true, true]);
        });

        it('should call startTestRun with device', () => {
          component.startTestRun();

          expect(testRunServiceMock.startTestrun).toHaveBeenCalledWith({
            status: DeviceStatus.VALID,
            manufacturer: 'Delta',
            model: 'O3-DIN-CPU',
            mac_addr: '00:1e:42:35:73:c4',
            firmware: 'firmware',
            test_modules: {
              connection: {
                enabled: true,
              },
              udmi: {
                enabled: true,
              },
            },
          });
        });

        it('should call fetchVersion', () => {
          component.startTestRun();

          expect(testRunServiceMock.fetchVersion).toHaveBeenCalled();
        });

        it('should not start testrun and should open MQTT error dialog when MQTT is disconnected', () => {
          testRunMqttServiceMock.isConnected.and.returnValue(false);
          const cancelSpy = spyOn(component, 'cancel');

          component.startTestRun();

          expect(testRunServiceMock.startTestrun).not.toHaveBeenCalled();
          expect(testRunServiceMock.fetchVersion).not.toHaveBeenCalled();
          expect(cancelSpy).toHaveBeenCalledWith(null);
          expect(mqttErrorDialogServiceMock.open).toHaveBeenCalled();
        });

        it('should open MQTT error dialog when startTestrun request times out', () => {
          testRunServiceMock.startTestrun.and.returnValue(
            throwError(() => new TimeoutError())
          );
          const cancelSpy = spyOn(component, 'cancel');

          component.startTestRun();

          expect(cancelSpy).toHaveBeenCalledWith(null);
          expect(mqttErrorDialogServiceMock.open).toHaveBeenCalled();
        });

        it('should open MQTT error dialog when Testrun is unreachable', () => {
          testRunServiceMock.startTestrun.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 0 }))
          );
          const cancelSpy = spyOn(component, 'cancel');

          component.startTestRun();

          expect(cancelSpy).toHaveBeenCalledWith(null);
          expect(mqttErrorDialogServiceMock.open).toHaveBeenCalled();
        });

        it('should open MQTT error dialog when MQTT drops while the start request is in flight', () => {
          testRunMqttServiceMock.isConnected.and.returnValues(true, false);
          const cancelSpy = spyOn(component, 'cancel');

          component.startTestRun();

          expect(testRunServiceMock.startTestrun).toHaveBeenCalled();
          expect(cancelSpy).toHaveBeenCalledWith(null);
          expect(mqttErrorDialogServiceMock.open).toHaveBeenCalled();
        });

        it('should keep the dialog open and not show MQTT error dialog on backend validation error', () => {
          testRunServiceMock.startTestrun.and.returnValue(
            throwError(
              () =>
                new HttpErrorResponse({
                  status: 409,
                  error: { error: 'Testrun cannot be started' },
                })
            )
          );
          const cancelSpy = spyOn(component, 'cancel');

          component.startTestRun();

          expect(cancelSpy).not.toHaveBeenCalled();
          expect(mqttErrorDialogServiceMock.open).not.toHaveBeenCalled();
        });
      });
    });

    describe('#ngAfterViewChecked', () => {
      it('should focus button with previously selected device', () => {
        component.prevDevice = device;
        const buttonSpy = spyOn(component, 'focusButton');
        component.ngAfterViewChecked();
        fixture.detectChanges();

        expect(component.prevDevice).toBeNull();
        expect(buttonSpy).toHaveBeenCalled();
      });

      it('should focus firmware', fakeAsync(() => {
        component.selectedDevice = device;
        component.setFirmwareFocus = true;
        component.ngAfterViewChecked();
        fixture.detectChanges();
        const firmwareSpy = spyOn(
          component.firmwareInput()?.nativeElement,
          'focus'
        );
        tick(100);

        expect(firmwareSpy).toHaveBeenCalled();
      }));
    });

    it('should focus element on focusButton ', () => {
      const deviceButton = compiled.querySelector(
        'app-device-item button'
      ) as HTMLButtonElement;
      const buttonFocusSpy = spyOn(deviceButton, 'focus');
      component.focusButton(deviceButton);

      expect(buttonFocusSpy).toHaveBeenCalled();
    });
  });

  describe('DOM tests', () => {
    describe('"Start new Testrun" title (WCAG 1.3.1, 2.4.6)', () => {
      /** The title, if it is the only heading of the form. */
      const getOnlyHeading = (): Element | null => {
        const headings = compiled.querySelectorAll(
          'h1, h2, h3, h4, h5, h6, [role="heading"]'
        );
        return headings.length === 1 ? headings[0] : null;
      };

      it('should be the only heading, a native level 2 heading, in both steps', () => {
        fixture.detectChanges();
        const headingOfDeviceStep = getOnlyHeading();
        component.selectedDevice = device;
        fixture.detectChanges();
        const headingOfTestsStep = getOnlyHeading();

        [headingOfDeviceStep, headingOfTestsStep].forEach(heading => {
          expect(heading?.tagName).toBe('H2');
          expect(heading?.textContent?.trim()).toBe('Start new Testrun');
          // Native semantics leave no ARIA heading role to keep in sync.
          expect(heading?.hasAttribute('role')).toBeFalse();
          expect(heading?.hasAttribute('aria-level')).toBeFalse();
        });
      });
    });

    describe('empty device', () => {
      beforeEach(() => {
        component.selectedDevice = null;
        fixture.detectChanges();
      });

      it('should have device list', () => {
        const deviceList = compiled.querySelectorAll('app-device-item');

        expect(deviceList.length).toEqual(2);
      });

      it('should select device on device click', () => {
        spyOn(component, 'deviceSelected');
        const deviceList = compiled.querySelector(
          'app-device-item button'
        ) as HTMLButtonElement;
        deviceList.click();

        expect(component.deviceSelected).toHaveBeenCalled();
      });

      it('should disable change device and start buttons', () => {
        const changeDevice = compiled.querySelector(
          '.progress-initiate-form-actions-change-device'
        ) as HTMLButtonElement;
        const start = compiled.querySelector(
          '.progress-initiate-form-actions-start'
        ) as HTMLButtonElement;

        expect(changeDevice.disabled).toEqual(true);
        expect(start.disabled).toEqual(true);
      });
    });

    describe('with device', () => {
      beforeEach(() => {
        component.selectedDevice = device;
        fixture.detectChanges();
      });

      it('should display selected device if device selected', () => {
        const deviceItem = compiled.querySelector('app-device-item');

        expect(deviceItem).toBeTruthy();
      });

      it('should show the selected device as static content, without a prohibited aria-label (WCAG 4.1.2)', () => {
        component.selectedDevice = {
          ...device,
          test_pack: TestingType.Qualification,
        };
        fixture.detectChanges();

        const summary = compiled.querySelector(
          'app-device-item.selected-device .device-item'
        ) as HTMLElement;

        expect(summary.tagName).toBe('DIV');
        expect(summary.hasAttribute('role'))
          .withContext('a generic element')
          .toBeFalse();
        expect(summary.hasAttribute('aria-label'))
          .withContext('aria-label is prohibited on generic elements')
          .toBeFalse();
        expect(summary.tabIndex).toBe(-1);
        expect(summary.innerText.replace(/\s+/g, ' ').trim()).toBe(
          'Device Qualification Delta O3-DIN-CPU'
        );
      });

      it('should display firmware if device selected', () => {
        const firmware = compiled.querySelector('input');

        expect(firmware).toBeTruthy();
      });

      it('should show the firmware required error as plain text, styled like the other errors', () => {
        component.firmware.setValue('');
        component.startTestRun();
        fixture.detectChanges();

        const error = compiled.querySelector(
          'mat-form-field mat-error'
        ) as HTMLElement;

        expect(error.textContent?.trim()).toBe('Firmware is required');
        expect(error.querySelector('strong, b'))
          .withContext('bold markup inside the error')
          .toBeNull();
        expect(descendantsWithDifferentFontWeight(error)).toEqual([]);
      });

      it('should display tests if device selected', () => {
        const testsForm = compiled.querySelector('.device-form-test-modules');
        const tests = compiled.querySelectorAll('.device-form-test-modules p');

        expect(testsForm).toBeTruthy();
        expect(tests[0].classList.contains('disabled')).toEqual(false);
        expect(tests.length).toEqual(2);
      });

      it('should change device on change device button click', () => {
        spyOn(component, 'changeDevice');
        const button = compiled.querySelector(
          '.progress-initiate-form-actions-change-device'
        ) as HTMLButtonElement;
        button.click();

        expect(component.changeDevice).toHaveBeenCalled();
      });

      it('should start test run on start button click', () => {
        spyOn(component, 'startTestRun');
        const button = compiled.querySelector(
          '.progress-initiate-form-actions-start'
        ) as HTMLButtonElement;
        button.click();

        expect(component.startTestRun).toHaveBeenCalled();
      });

      describe('test modules error', () => {
        const TEST_MODULES_ERROR =
          'At least one test has to be selected to start test run.';

        const getError = () =>
          compiled.querySelector<HTMLElement>('mat-error.device-tests-error');
        const getGroup = () =>
          compiled.querySelector(
            'app-device-tests [role="group"]'
          ) as HTMLElement;
        const getCheckboxes = () =>
          Array.from(
            compiled.querySelectorAll<HTMLInputElement>(
              'app-device-tests input[type="checkbox"]'
            )
          );
        const clickChangeDevice = () => {
          (
            compiled.querySelector(
              '.progress-initiate-form-actions-change-device'
            ) as HTMLButtonElement
          ).click();
          fixture.detectChanges();
        };

        beforeEach(() => {
          component.firmware.setValue('firmware');
          component.test_modules.setValue([false, false]);
          (
            compiled.querySelector(
              '.progress-initiate-form-actions-start'
            ) as HTMLButtonElement
          ).click();
          fixture.detectChanges();
        });

        it('should mark the test modules invalid and describe them by the error', () => {
          const error = getError() as HTMLElement;
          expect(error.textContent?.trim()).toBe(TEST_MODULES_ERROR);
          expect(error.id).toBeTruthy();
          expect(document.querySelectorAll(`[id="${error.id}"]`).length)
            .withContext('the error id is unique')
            .toBe(1);

          const group = getGroup();
          expect(group.getAttribute('aria-invalid')).toBe('true');
          expect(
            textOfIdRefs(group.getAttribute('aria-describedby'))
          ).toContain(TEST_MODULES_ERROR);

          const checkboxes = getCheckboxes();
          expect(checkboxes.length).toBe(2);
          checkboxes.forEach(checkbox => {
            expect(checkbox.getAttribute('aria-invalid')).toBe('true');
            expect(
              textOfIdRefs(checkbox.getAttribute('aria-describedby'))
            ).toBe(TEST_MODULES_ERROR);
          });
        });

        it('should announce the error when it appears', () => {
          const error = getError() as HTMLElement;

          expect(error.getAttribute('role')).toBe('alert');
          expect(error.getAttribute('aria-live')).toBe('polite');
        });

        it('should clear the error and the invalid state once a test module is selected', () => {
          getCheckboxes()[0].click();
          fixture.detectChanges();

          expect(getError()).toBeNull();
          const group = getGroup();
          expect(group.hasAttribute('aria-invalid')).toBeFalse();
          expect(
            textOfIdRefs(group.getAttribute('aria-describedby'))
          ).not.toContain(TEST_MODULES_ERROR);
          getCheckboxes().forEach(checkbox => {
            expect(checkbox.hasAttribute('aria-invalid')).toBeFalse();
            expect(checkbox.hasAttribute('aria-describedby')).toBeFalse();
          });
        });

        it('should not flag the test modules again before the next Start', async () => {
          const checkbox = getCheckboxes()[0];
          checkbox.click(); // Selecting a test module clears the error.
          fixture.detectChanges();
          checkbox.click(); // No test module is selected again.
          fixture.detectChanges();
          // Tabbing away marks the test modules as touched.
          checkbox.dispatchEvent(new Event('blur'));
          await fixture.whenStable();
          fixture.detectChanges();

          expect(getError()).toBeNull();
          expect(getGroup().hasAttribute('aria-invalid')).toBeFalse();
          getCheckboxes().forEach(input => {
            expect(input.hasAttribute('aria-invalid')).toBeFalse();
          });
        });

        it('should clear the error when going back to change the device', () => {
          clickChangeDevice();

          expect(compiled.querySelectorAll('app-device-item').length)
            .withContext('device list of step 1')
            .toBe(2);
          expect(getError()).toBeNull();
        });

        it('should not carry the error over to the next selected device', () => {
          clickChangeDevice();
          component.selectedDevice = device;
          fixture.detectChanges();

          expect(getError()).toBeNull();
          expect(getGroup().hasAttribute('aria-invalid')).toBeFalse();
          getCheckboxes().forEach(checkbox => {
            expect(checkbox.hasAttribute('aria-invalid')).toBeFalse();
            expect(checkbox.hasAttribute('aria-describedby')).toBeFalse();
          });
        });
      });
    });

    it('should has loader element', () => {
      const spinner = compiled.querySelector('app-spinner');

      expect(spinner).toBeTruthy();
    });
  });
});
