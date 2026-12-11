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
import { inject, Injectable } from '@angular/core';
import { _IdGenerator } from '@angular/cdk/a11y';
import { MatDialog } from '@angular/material/dialog';
import { SimpleDialogComponent } from '../components/simple-dialog/simple-dialog.component';
import { WINDOW } from '../providers/window.provider';

export const MQTT_ERROR_MESSAGE =
  'Unable to connect and update test status. Please restart the application to try again.';

/**
 * Surfaces the blocking "MQTT connection lost" dialog.
 *
 * Kept separate from TestrunDialogService so that the testrun initiate form
 * (which TestrunDialogService opens) can depend on it without creating a
 * circular import.
 */
@Injectable({ providedIn: 'root' })
export class MqttErrorDialogService {
  private dialog = inject(MatDialog);
  private idGenerator = inject(_IdGenerator);
  private window = inject<Window>(WINDOW);
  private isDialogOpen = false;

  /** Whether the blocking MQTT error dialog is currently displayed. */
  isOpen(): boolean {
    return this.isDialogOpen;
  }

  /**
   * Opens a persistent, non-dismissible dialog informing the user that the
   * connection to the MQTT service was lost. It can only be cleared by
   * restarting the application: Escape and backdrop clicks are ignored, and
   * its only control, "Reload", reloads the page, so that keyboard users are
   * not trapped in it. Any other open dialog is closed first, and repeated
   * calls while it is displayed are ignored.
   */
  open(): void {
    if (this.isDialogOpen) {
      return;
    }
    this.isDialogOpen = true;
    this.dialog.closeAll();
    const contentId = this.idGenerator.getId('app-mqtt-error-dialog-content-');
    this.dialog
      .open(SimpleDialogComponent, {
        // Named by its `mat-dialog-title`, "Connection Error", which an
        // `ariaLabel` would override. Screen readers announce the message with
        // the name.
        ariaDescribedBy: contentId,
        // Exposes the page behind as inert to assistive technologies.
        ariaModal: true,
        role: 'alertdialog',
        data: {
          icon: 'error',
          title: 'Connection Error',
          content: MQTT_ERROR_MESSAGE,
          contentId,
          confirmName: 'Reload',
          isPersistent: true,
        },
        autoFocus: true,
        hasBackdrop: true,
        disableClose: true,
        panelClass: ['simple-dialog', 'mqtt-error-dialog'],
      })
      .afterClosed()
      .subscribe(reload => {
        this.isDialogOpen = false;
        if (reload) {
          this.window.location.reload();
        }
      });
  }
}
