/**
 * Copyright 2025 Google LLC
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
import { ApplicationRef, NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import {
  MatDialog,
  MatDialogConfig,
  MatDialogRef,
} from '@angular/material/dialog';
import { firstValueFrom, Subject } from 'rxjs';

import {
  MQTT_ERROR_MESSAGE,
  MqttErrorDialogService,
} from './mqtt-error-dialog.service';
import { SimpleDialogComponent } from '../components/simple-dialog/simple-dialog.component';
import { FocusManagerService } from './focus-manager.service';
import { WINDOW } from '../providers/window.provider';

describe('MqttErrorDialogService', () => {
  let service: MqttErrorDialogService;
  let dialog: MatDialog;
  let afterClosed$: Subject<boolean | undefined>;
  let openSpy: jasmine.Spy;
  let closeAllSpy: jasmine.Spy;
  let windowMock: { location: { reload: jasmine.Spy } };

  beforeEach(() => {
    windowMock = { location: { reload: jasmine.createSpy('reload') } };
    TestBed.configureTestingModule({
      providers: [{ provide: WINDOW, useValue: windowMock }],
    });
    service = TestBed.inject(MqttErrorDialogService);
    dialog = TestBed.inject(MatDialog);
    afterClosed$ = new Subject<boolean | undefined>();
    closeAllSpy = spyOn(dialog, 'closeAll');
    openSpy = spyOn(dialog, 'open').and.returnValue({
      afterClosed: () => afterClosed$,
    } as unknown as MatDialogRef<SimpleDialogComponent>);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should expose the exact required error message', () => {
    expect(MQTT_ERROR_MESSAGE).toBe(
      'Unable to connect and update test status. Please restart the application to try again.'
    );
  });

  it('should close other dialogs and open a persistent, non-dismissible dialog', () => {
    service.open();

    const config = openSpy.calls.mostRecent().args[1] as MatDialogConfig;
    expect(closeAllSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledOnceWith(SimpleDialogComponent, {
      ariaDescribedBy: config.data.contentId,
      ariaModal: true,
      role: 'alertdialog',
      data: {
        icon: 'error',
        title: 'Connection Error',
        content: MQTT_ERROR_MESSAGE,
        contentId: jasmine.stringMatching(/^app-mqtt-error-dialog-content-/),
        confirmName: 'Reload',
        isPersistent: true,
      },
      autoFocus: true,
      hasBackdrop: true,
      disableClose: true,
      panelClass: ['simple-dialog', 'mqtt-error-dialog'],
    });
    expect(service.isOpen()).toBeTrue();
  });

  it('should reload the page when the dialog is closed by its "Reload" action', () => {
    service.open();
    afterClosed$.next(true);

    expect(windowMock.location.reload).toHaveBeenCalledTimes(1);
    expect(service.isOpen()).toBeFalse();
  });

  it('should not reload the page when the dialog is closed otherwise', () => {
    service.open();
    afterClosed$.next(undefined); // E.g. closed on navigation.

    expect(windowMock.location.reload).not.toHaveBeenCalled();
    expect(service.isOpen()).toBeFalse();
  });

  it('should open the dialog only once while it is displayed', () => {
    service.open();
    service.open();

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(closeAllSpy).toHaveBeenCalledTimes(1);
  });

  it('should allow the dialog to be re-opened after it was closed', () => {
    service.open();
    afterClosed$.next(undefined);

    expect(service.isOpen()).toBeFalse();

    service.open();

    expect(openSpy).toHaveBeenCalledTimes(2);
  });
});

describe('MqttErrorDialogService "Connection Error" dialog (WCAG 2.1.1, 2.1.2, 4.1.2)', () => {
  let service: MqttErrorDialogService;
  let dialog: MatDialog;
  let windowMock: { location: { reload: jasmine.Spy } };

  beforeEach(() => {
    windowMock = { location: { reload: jasmine.createSpy('reload') } };
    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: windowMock },
        // Without animations, as with prefers-reduced-motion, the dialog opens
        // and closes in a microtask.
        {
          provide: MATERIAL_ANIMATIONS,
          useValue: { animationsDisabled: true },
        },
        // Leaves initial focus to the dialog itself, which moves it at once.
        {
          provide: FocusManagerService,
          useValue: jasmine.createSpyObj<FocusManagerService>([
            'focusFirstElementInContainer',
          ]),
        },
      ],
    });
    service = TestBed.inject(MqttErrorDialogService);
    dialog = TestBed.inject(MatDialog);
  });

  afterEach(() => {
    dialog.closeAll();
  });

  /**
   * Opens the dialog as a lost MQTT connection does and returns its
   * `role="alertdialog"` element once it has moved focus into itself.
   */
  async function openConnectionErrorDialog(): Promise<HTMLElement> {
    // Opened in the Angular zone, as from an MQTT event, so that it renders.
    TestBed.inject(NgZone).run(() => service.open());
    await firstValueFrom(dialog.openDialogs[0].afterOpened());
    // The dialog moves focus and registers its title id after a render.
    await TestBed.inject(ApplicationRef).whenStable();
    return document.querySelector(
      '.mqtt-error-dialog mat-dialog-container'
    ) as HTMLElement;
  }

  it('should mark the dialog as a modal alert dialog', async () => {
    const container = await openConnectionErrorDialog();

    expect(container.getAttribute('role')).toBe('alertdialog');
    expect(container.getAttribute('aria-modal')).toBe('true');
  });

  it('should name the dialog by its visible "Connection Error" heading', async () => {
    const container = await openConnectionErrorDialog();
    const heading = container.querySelector(
      'h2.simple-dialog-title'
    ) as HTMLElement;

    expect(textOfIdRefs(container.getAttribute('aria-labelledby'))).toBe(
      'Connection Error'
    );
    expect(container.getAttribute('aria-labelledby')).toBe(heading?.id);
    // A static name would override the visible heading.
    expect(container.hasAttribute('aria-label')).toBeFalse();
  });

  it('should describe the dialog by its message', async () => {
    const container = await openConnectionErrorDialog();
    const descriptionId = container.getAttribute('aria-describedby');

    expect(textOfIdRefs(descriptionId)).toBe(MQTT_ERROR_MESSAGE);
    // The id is unique and belongs to the message inside this dialog.
    expect(document.querySelectorAll(`[id="${descriptionId}"]`).length).toBe(1);
    expect(container.querySelector(`[id="${descriptionId}"]`)).toBe(
      container.querySelector('.simple-dialog-content')
    );
  });

  it('should move focus to its "Reload" button, its only control, when it opens', async () => {
    const container = await openConnectionErrorDialog();
    const checker = TestBed.inject(InteractivityChecker);
    const tabbables = Array.from(
      container.querySelectorAll<HTMLElement>('*')
    ).filter(element => checker.isTabbable(element));

    // With a single control, Tab and Shift+Tab keep focus on it.
    expect(tabbables.map(element => element.textContent?.trim())).toEqual([
      'Reload',
    ]);
    expect(document.activeElement)
      .withContext('focused element')
      .toBe(container.querySelector('mat-dialog-actions button'));
  });

  it('should stay open on Escape and reload the page from its "Reload" button', async () => {
    const container = await openConnectionErrorDialog();

    (document.activeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        bubbles: true,
      })
    );
    await TestBed.inject(ApplicationRef).whenStable();

    // Persistent: Escape does not dismiss it, so no other dialog is reachable.
    expect(dialog.openDialogs.length).withContext('open dialogs').toBe(1);
    expect(document.body.contains(container)).toBeTrue();
    expect(windowMock.location.reload).not.toHaveBeenCalled();

    const reloadButton = container.querySelector(
      'mat-dialog-actions button'
    ) as HTMLButtonElement | null;
    expect(reloadButton?.textContent?.trim()).toBe('Reload');
    reloadButton?.click(); // Enter or Space on a button clicks it.
    await TestBed.inject(ApplicationRef).whenStable();

    expect(dialog.openDialogs.length).withContext('open dialogs').toBe(0);
    expect(windowMock.location.reload).toHaveBeenCalledTimes(1);
  });
});

/** Text of the elements referenced by an `aria-labelledby`/`aria-describedby` value. */
function textOfIdRefs(idRefs: string | null): string {
  return (idRefs ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map(id => document.getElementById(id)?.textContent?.trim() ?? '')
    .join(' ');
}
