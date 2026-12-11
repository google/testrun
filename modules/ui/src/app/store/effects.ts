/*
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

import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import {
  distinctUntilChanged,
  map,
  switchMap,
  tap,
  withLatestFrom,
} from 'rxjs/operators';

import * as AppActions from './actions';
import { AppState } from './state';
import { TestRunService } from '../services/test-run.service';
import {
  asapScheduler,
  filter,
  observeOn,
  Subject,
  timer,
  take,
  catchError,
  EMPTY,
  Subscription,
} from 'rxjs';
import {
  selectIsOpenWaitSnackBar,
  selectSystemConfig,
  selectSystemStatus,
} from './selectors';
import {
  IDLE_STATUS,
  StatusOfTestrun,
  TestReportsList,
} from '../model/testrun-status';
import {
  fetchSystemStatusSuccess,
  setIsTestingComplete,
  setReports,
  setStatus,
  setTestrunStatus,
  stopInterval,
  updateInternetConnection,
} from './actions';
import { takeUntil } from 'rxjs/internal/operators/takeUntil';
import { NotificationService } from '../services/notification.service';
import { Profile } from '../model/profile';
import { DeviceStatus } from '../model/device';
import { TestRunMqttService } from '../services/test-run-mqtt.service';
import { MqttErrorDialogService } from '../services/mqtt-error-dialog.service';
import { LoaderService } from '../services/loader.service';
import { MonitoringTimerService } from '../services/monitoring-timer.service';
import { InternetConnection } from '../model/topic';
import { SystemConfig, SystemInterfaces } from '../model/setting';

const WAIT_TO_OPEN_SNACKBAR_MS = 60 * 1000;

@Injectable()
export class AppEffects {
  private actions$ = inject(Actions);
  private testrunService = inject(TestRunService);
  private testrunMqttService = inject(TestRunMqttService);
  private mqttErrorDialogService = inject(MqttErrorDialogService);
  private loaderService = inject(LoaderService);
  private store = inject<Store<AppState>>(Store);
  private notificationService = inject(NotificationService);
  private monitoringTimerService = inject(MonitoringTimerService);

  private isSinglePortMode: boolean | undefined = false;
  private statusSubscription: Subscription | undefined;
  private internetSubscription: Subscription | undefined;
  private connectionSubscription: Subscription | undefined;
  private destroyWaitDeviceInterval$: Subject<boolean> = new Subject<boolean>();

  onFetchSystemConfigSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.fetchSystemConfigSuccess),
      tap(
        ({ systemConfig }) => (this.isSinglePortMode = systemConfig.single_intf)
      ),
      map(({ systemConfig }) =>
        AppActions.setHasConnectionSettings({
          hasConnectionSettings:
            systemConfig.network != null && !!systemConfig.network.device_intf,
        })
      )
    );
  });

  onSetDevices$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.setDevices),
      map(({ devices }) =>
        AppActions.setHasDevices({ hasDevices: devices.length > 0 })
      )
    );
  });

  onSetExpiredDevices$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.setDevices),
      map(({ devices }) =>
        AppActions.setHasExpiredDevices({
          hasExpiredDevices: devices.some(
            device => device.status === DeviceStatus.INVALID
          ),
        })
      )
    );
  });

  onSetIsAllDevicesOutdated$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.setDevices),
      map(({ devices }) =>
        AppActions.setIsAllDevicesOutdated({
          isAllDevicesOutdated: devices.every(
            device => device.status === DeviceStatus.INVALID
          ),
        })
      )
    );
  });

  onSetRiskProfiles$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.setRiskProfiles),
      map(({ riskProfiles }) =>
        AppActions.setHasRiskProfiles({
          hasRiskProfiles: riskProfiles.length > 0,
        })
      )
    );
  });

  onSetTestrunStatus$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.setTestrunStatus),
      map(({ systemStatus }) => {
        const isInProgressDevice =
          this.testrunService.testrunInProgress(systemStatus?.status) ||
          systemStatus.status === StatusOfTestrun.Cancelling ||
          systemStatus.status === StatusOfTestrun.Stopping;
        return AppActions.setDeviceInProgress({
          device: isInProgressDevice ? systemStatus.device : null,
        });
      })
    );
  });

  /**
   * Ties the monitoring countdown to the Monitoring phase rather than to the
   * timer on the Testing page, which is destroyed whenever another page is
   * opened. Starts the countdown when the phase starts, on any page, unless
   * one is already running (e.g. after a browser refresh), and forgets it
   * when the phase ends, so that the next phase starts a new one.
   */
  onMonitoringPhaseChange$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(AppActions.setTestrunStatus),
        map(
          ({ systemStatus }) =>
            systemStatus?.status === StatusOfTestrun.Monitoring
        ),
        distinctUntilChanged(),
        withLatestFrom(this.store.select(selectSystemConfig)),
        tap(([isMonitoring, systemConfig]) => {
          if (!isMonitoring) {
            this.monitoringTimerService.clearSession();
          } else if (
            systemConfig?.monitor_period &&
            !this.monitoringTimerService.getActiveSession()
          ) {
            this.monitoringTimerService.startSession(
              Number(systemConfig.monitor_period)
            );
          }
        })
      );
    },
    { dispatch: false }
  );

  onFetchSystemStatus$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.fetchSystemStatus),
      switchMap(() =>
        this.testrunService.fetchSystemStatus().pipe(
          map(systemStatus => {
            return AppActions.fetchSystemStatusSuccess({ systemStatus });
          })
        )
      )
    );
  });

  onStopTestrun$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(AppActions.setIsStopTestrun),
        switchMap(() => {
          return this.testrunService.stopTestrun();
        })
      );
    },
    { dispatch: false }
  );

  onStopInterval$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(AppActions.stopInterval),
        tap(() => {
          this.statusSubscription?.unsubscribe();
          this.internetSubscription?.unsubscribe();
          this.connectionSubscription?.unsubscribe();
        })
      );
    },
    { dispatch: false }
  );

  onFetchSystemStatusSuccess$ = createEffect(
    () => {
      return this.actions$.pipe(
        ofType(AppActions.fetchSystemStatusSuccess),
        tap(({ systemStatus }) => {
          this.store.dispatch(
            setIsTestingComplete({
              isTestingComplete: this.isTestrunFinished(systemStatus.status),
            })
          );
          if (
            this.testrunService.testrunInProgress(systemStatus.status) ||
            systemStatus.status === StatusOfTestrun.Stopping
          ) {
            this.pullingSystemStatusData();
            this.fetchInternetConnection();
          } else if (
            !this.testrunService.testrunInProgress(systemStatus.status)
          ) {
            this.store.dispatch(stopInterval());
          }
        }),
        withLatestFrom(
          this.store.select(selectIsOpenWaitSnackBar),
          this.store.select(selectSystemStatus)
        ),
        tap(([{ systemStatus }, isOpenWaitSnackBar]) => {
          if (
            systemStatus?.status === StatusOfTestrun.WaitingForDevice &&
            !isOpenWaitSnackBar
          ) {
            this.showSnackBar();
          }
          if (systemStatus?.status !== StatusOfTestrun.WaitingForDevice) {
            if (isOpenWaitSnackBar) {
              this.notificationService.dismissWithTimout();
            } else {
              this.destroyWaitDeviceInterval$.next(true);
            }
          }
        }),
        tap(([{ systemStatus }, , status]) => {
          // for app - requires only status
          if (systemStatus.status !== status?.status) {
            this.store.dispatch(setStatus({ status: systemStatus.status }));
          }
          this.store.dispatch(setTestrunStatus({ systemStatus: systemStatus }));
        })
      );
    },
    { dispatch: false }
  );

  onFetchRiskProfiles$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.fetchRiskProfiles),
      switchMap(() =>
        this.testrunService.fetchProfiles().pipe(
          map((riskProfiles: Profile[]) => {
            return AppActions.setRiskProfiles({ riskProfiles });
          })
        )
      )
    );
  });

  onFetchReports$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.fetchReports),
      switchMap(() =>
        this.testrunService.getReports().pipe(
          map((reports: TestReportsList | null) => {
            if (reports !== null) {
              return AppActions.setReports({ reports });
            }
            return AppActions.setReports({ reports: [] });
          }),
          catchError(() => {
            this.store.dispatch(setReports({ reports: [] }));
            return EMPTY;
          })
        )
      )
    );
  });

  checkStatusInReports$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.setReports),
      withLatestFrom(this.store.select(selectSystemStatus)),
      filter(([, systemStatus]) => {
        return (
          systemStatus != null && this.isTestrunFinished(systemStatus.status)
        );
      }),
      filter(([{ reports }, systemStatus]) => {
        return (
          !reports?.some(report => report.report === systemStatus!.report) ||
          false
        );
      }),
      map(() =>
        AppActions.fetchSystemStatusSuccess({ systemStatus: IDLE_STATUS })
      )
    );
  });

  onFetchInterfaces$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.fetchInterfaces),
      switchMap(() =>
        this.testrunService.getSystemInterfaces().pipe(
          map((interfaces: SystemInterfaces) => {
            return AppActions.fetchInterfacesSuccess({ interfaces });
          })
        )
      )
    );
  });

  onFetchSystemConfig$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.fetchSystemConfig),
      switchMap(() =>
        this.testrunService.getSystemConfig().pipe(
          map((systemConfig: SystemConfig) => {
            return AppActions.fetchSystemConfigSuccess({ systemConfig });
          })
        )
      )
    );
  });

  private isTestrunFinished(status: string) {
    return (
      status === StatusOfTestrun.Complete ||
      status === StatusOfTestrun.Proceed ||
      status === StatusOfTestrun.DoNotProceed ||
      status === StatusOfTestrun.Error
    );
  }

  private showSnackBar() {
    timer(WAIT_TO_OPEN_SNACKBAR_MS)
      .pipe(
        take(1),
        takeUntil(this.destroyWaitDeviceInterval$),
        withLatestFrom(this.store.select(selectSystemStatus)),
        tap(([, systemStatus]) => {
          if (systemStatus?.status === StatusOfTestrun.WaitingForDevice) {
            this.notificationService.openSnackBar();
            this.destroyWaitDeviceInterval$.next(true);
          }
        })
      )
      .subscribe();
  }

  private pullingSystemStatusData(): void {
    if (
      this.statusSubscription === undefined ||
      this.statusSubscription?.closed
    ) {
      this.statusSubscription = this.testrunMqttService
        .getStatus()
        .subscribe(systemStatus => {
          this.store.dispatch(fetchSystemStatusSuccess({ systemStatus }));
        });
    }
    if (
      this.connectionSubscription === undefined ||
      this.connectionSubscription?.closed
    ) {
      // Scenario 2: MQTT drops while a testrun is active. One-shot: the
      // application has to be restarted to recover. Handled asynchronously so
      // that an already-lost connection is processed after the current status
      // update has been fully applied (and can then be cleaned up).
      this.connectionSubscription = this.testrunMqttService
        .getConnectionState()
        .pipe(
          filter(isConnected => !isConnected),
          take(1),
          observeOn(asapScheduler)
        )
        .subscribe(() => {
          this.handleMqttConnectionLoss();
        });
    }
  }

  /**
   * Stops tracking the testrun immediately (no orphaned subscriptions,
   * timers, snackbars or spinners), resets the status to idle and surfaces the
   * blocking MQTT error dialog.
   */
  private handleMqttConnectionLoss(): void {
    this.store.dispatch(stopInterval());
    this.destroyWaitDeviceInterval$.next(true);
    this.notificationService.dismissSnackBar();
    this.loaderService.setLoading(false);
    this.store.dispatch(
      setIsTestingComplete({
        isTestingComplete: false,
      })
    );
    this.store.dispatch(setStatus({ status: StatusOfTestrun.Idle }));
    this.store.dispatch(setTestrunStatus({ systemStatus: IDLE_STATUS }));
    this.mqttErrorDialogService.open();
  }

  private fetchInternetConnection() {
    if (this.isSinglePortMode) {
      return;
    }
    if (
      this.internetSubscription === undefined ||
      this.internetSubscription?.closed
    ) {
      this.internetSubscription = this.testrunMqttService
        .getInternetConnection()
        .subscribe((internetConnection: InternetConnection) => {
          this.store.dispatch(
            updateInternetConnection({
              internetConnection: internetConnection.connection,
            })
          );
        });
    }
  }
}
