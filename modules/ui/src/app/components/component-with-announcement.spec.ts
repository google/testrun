/**
 * Copyright 2026 Google LLC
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
import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { FocusManagerService } from '../services/focus-manager.service';
import { SimpleDialogComponent } from './simple-dialog/simple-dialog.component';

describe('ComponentWithAnnouncement', () => {
  let dialog: MatDialog;
  let announceSpy: jasmine.Spy<LiveAnnouncer['announce']>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        // Without animations, as with prefers-reduced-motion, the dialog
        // reports that it has opened in a microtask after `open()`.
        {
          provide: MATERIAL_ANIMATIONS,
          useValue: { animationsDisabled: true },
        },
        {
          provide: FocusManagerService,
          useValue: jasmine.createSpyObj<FocusManagerService>([
            'focusFirstElementInContainer',
          ]),
        },
      ],
    });
    dialog = TestBed.inject(MatDialog);
    announceSpy = spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    announceSpy.and.resolveTo();
  });

  afterEach(() => {
    dialog.closeAll();
  });

  /** Opens a dialog that announces its title, as from a click. */
  function openDialog(): MatDialogRef<SimpleDialogComponent> {
    return TestBed.inject(NgZone).run(() =>
      dialog.open(SimpleDialogComponent, { data: { title: 'Delete device?' } })
    );
  }

  it('should announce the dialog title once the dialog has opened', async () => {
    const dialogRef = openDialog();

    await firstValueFrom(dialogRef.afterOpened());

    expect(announceSpy).toHaveBeenCalledOnceWith('Delete device?', 'assertive');
  });

  it('should not announce the dialog title if the dialog closes before it has opened', async () => {
    const dialogRef = openDialog();
    dialogRef.close();

    await firstValueFrom(dialogRef.afterClosed());

    expect(announceSpy).not.toHaveBeenCalled();
  });
});
