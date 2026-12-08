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
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';
import { Observable } from 'rxjs/internal/Observable';
import { Device } from '../model/device';
import { catchError, map, of, retry } from 'rxjs';
import { SystemConfig, SystemInterfaces } from '../model/setting';
import {
  StatusOfTestResult,
  StatusOfTestrun,
  StatusResultClassName,
  TestReportsList,
  TestrunStatus,
} from '../model/testrun-status';
import { Version } from '../model/version';
import { Certificate } from '../model/certificate';
import {
  Profile,
  ProfileFormat,
  ProfileRisk,
  RiskResultClassName,
} from '../model/profile';
import { QuestionFormat } from '../model/question';

const isDevServer = window.location.port === '4200';
const API_URL = isDevServer ? 'http://localhost:8000' : '/api';
export const SYSTEM_START = '/system/start';
export const SYSTEM_STOP = '/system/stop';
export const EXPORT = '/export';

export const UNAVAILABLE_VERSION = {
  installed_version: 'v?.?',
  update_available: false,
  latest_version: 'v?.?',
  latest_version_url: '',
};

/**
 * The `filename*` parameter of a `Content-Disposition` header, encoded as
 * RFC 5987 describes: `charset'language'percent-encoded-name`.
 */
const ENCODED_FILE_NAME = /\bfilename\*\s*=\s*[\w-]+'[^']*'([^;\s]+)/i;
/** The `filename` parameter of a `Content-Disposition` header. */
const FILE_NAME = /\bfilename\s*=\s*(?:"([^"]*)"|([^;\s]+))/i;
/** Characters that file names cannot contain on Windows, e.g. `:`. */
const NOT_ALLOWED_IN_FILE_NAMES = /[\\/:*?"<>|]/g;

/**
 * Returns the file name that a `Content-Disposition` header gives (RFC 6266),
 * e.g. `2097270283f4_2026-12-04T09:17:03.zip` for
 * `attachment; filename*=utf-8''2097270283f4_2026-12-04T09%3A17%3A03.zip`.
 * Prefers `filename*` to `filename`, as RFC 6266 recommends.
 */
function getFileName(contentDisposition: string | null): string | null {
  if (!contentDisposition) {
    return null;
  }
  const encoded = ENCODED_FILE_NAME.exec(contentDisposition);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      // Not UTF-8 percent-encoding, e.g. ISO-8859-1: falls back to `filename`.
    }
  }
  const plain = FILE_NAME.exec(contentDisposition);
  return plain ? (plain[1] ?? plain[2]) : null;
}

/**
 * Replaces the characters that file names cannot contain, e.g. the colons of
 * a time, so that every browser saves the file under the same name: each
 * replaces them its own way.
 */
function toSafeFileName(name: string): string {
  return name.replace(NOT_ALLOWED_IN_FILE_NAMES, '_');
}

@Injectable({
  providedIn: 'root',
})
export class TestRunService {
  private http = inject(HttpClient);

  private version = new BehaviorSubject<Version | null>(null);

  changeReportURL(url: string): string {
    if (!url) {
      return '';
    }
    // replace url part before '/report' from static to dynamic API URL
    return url.replace(/^.*(?=\/report|\/export)/, API_URL);
  }

  fetchDevices(): Observable<Device[]> {
    return this.http
      .get<Required<Device>[]>(`${API_URL}/devices`)
      .pipe(
        map(items =>
          items.sort(
            (a, b) =>
              new Date(b.modified_at).getTime() -
              new Date(a.modified_at).getTime()
          )
        )
      );
  }

  getSystemConfig(): Observable<SystemConfig> {
    return this.http.get<SystemConfig>(`${API_URL}/system/config`);
  }

  createSystemConfig(data: SystemConfig): Observable<SystemConfig> {
    return this.http
      .post<SystemConfig>(`${API_URL}/system/config`, data)
      .pipe(retry(1));
  }

  getSystemInterfaces(): Observable<SystemInterfaces> {
    return this.http.get<SystemInterfaces>(`${API_URL}/system/interfaces`);
  }

  fetchSystemStatus() {
    return this.http.get<TestrunStatus>(`${API_URL}/system/status`).pipe(
      map(result => {
        result.report = this.changeReportURL(result.report);
        result.export = this.changeReportURL(result.export);
        return result;
      }),
      catchError(() => {
        return of({} as TestrunStatus);
      })
    );
  }

  stopTestrun(): Observable<boolean> {
    return this.http
      .post<{ success: string }>(`${API_URL}${SYSTEM_STOP}`, {})
      .pipe(
        catchError(() => of(false)),
        map(res => !!res)
      );
  }

  shutdownTestrun(): Observable<boolean> {
    return this.http
      .post<{ success: string }>(`${API_URL}/system/shutdown`, {})
      .pipe(map(() => true));
  }

  getTestModules(): Observable<string[]> {
    return this.http
      .get<string[]>(`${API_URL}/system/modules`)
      .pipe(catchError(() => of([])));
  }

  saveDevice(device: Device): Observable<boolean> {
    return this.http
      .post<boolean>(`${API_URL}/device`, JSON.stringify(device))
      .pipe(
        map(() => true),
        catchError(() => of(false))
      );
  }

  editDevice(device: Device, mac_addr: string): Observable<boolean> {
    type EditDeviceRequest = {
      mac_addr: string; // original mac address
      device: Device;
    };
    const request: EditDeviceRequest = {
      mac_addr,
      device,
    };

    return this.http
      .post<boolean>(`${API_URL}/device/edit`, JSON.stringify(request))
      .pipe(
        map(() => true),
        catchError(() => of(false))
      );
  }

  deleteDevice(device: Device): Observable<boolean> {
    return this.http
      .delete<boolean>(`${API_URL}/device`, {
        body: JSON.stringify(device),
      })
      .pipe(
        map(() => true),
        catchError(() => of(false))
      );
  }

  getReports(): Observable<TestReportsList | null> {
    return this.http.get<TestReportsList>(`${API_URL}/reports`).pipe(
      map(result => {
        result.forEach(item => {
          item.report = this.changeReportURL(item.report);
          item.export = this.changeReportURL(item.export);
        });
        return result;
      })
    );
  }

  public getResultClass(result: string): StatusResultClassName {
    return {
      green:
        result === StatusOfTestResult.Compliant ||
        result === StatusOfTestrun.Proceed ||
        result === StatusOfTestResult.CompliantLimited ||
        result === StatusOfTestResult.CompliantHigh,
      red:
        result === StatusOfTestResult.NonCompliant ||
        result === StatusOfTestrun.DoNotProceed ||
        result === StatusOfTestResult.Error,
      blue:
        result === StatusOfTestResult.SmartReady ||
        result === StatusOfTestResult.InProgress,
      cyan: result === StatusOfTestResult.Info,
      grey:
        result === StatusOfTestResult.NotDetected ||
        result === StatusOfTestResult.NotStarted ||
        result === StatusOfTestResult.Skipped ||
        result === StatusOfTestResult.Disabled,
    };
  }

  getRiskClass(riskResult: string): RiskResultClassName {
    return {
      red: riskResult === ProfileRisk.HIGH,
      cyan: riskResult === ProfileRisk.LIMITED,
    };
  }

  testrunInProgress(status?: string | null): boolean {
    return (
      status === StatusOfTestrun.InProgress ||
      status === StatusOfTestrun.WaitingForDevice ||
      status === StatusOfTestrun.Starting ||
      status === StatusOfTestrun.Monitoring ||
      status === StatusOfTestrun.Validating
    );
  }

  startTestrun(device: Device): Observable<TestrunStatus> {
    return this.http.post<TestrunStatus>(
      `${API_URL}${SYSTEM_START}`,
      JSON.stringify({ device })
    );
  }

  getVersion(): BehaviorSubject<Version | null> {
    return this.version;
  }

  fetchVersion(): void {
    this.http
      .get<Version>(`${API_URL}/system/version`)
      .pipe(
        catchError(() => {
          const previousVersion = this.version.value?.installed_version
            ? this.version.value
            : UNAVAILABLE_VERSION;
          return of(previousVersion);
        })
      )
      .subscribe(version => {
        this.version.next(version);
      });
  }

  getReportLink(url: string): string {
    return `${url}`;
  }

  deleteReport(url: string): Observable<boolean> {
    return this.http.delete<boolean>(`${API_URL}${url}`).pipe(
      catchError(() => of(false)),
      map(res => !!res)
    );
  }

  fetchProfiles(): Observable<Profile[]> {
    return this.http
      .get<Required<Profile>[]>(`${API_URL}/profiles`)
      .pipe(
        map(items =>
          items.sort(
            (a, b) =>
              new Date(b.created).getTime() - new Date(a.created).getTime()
          )
        )
      );
  }

  deleteProfile(name: string): Observable<boolean> {
    return this.http
      .delete<boolean>(`${API_URL}/profiles`, {
        body: JSON.stringify({ name }),
      })
      .pipe(
        catchError(() => of(false)),
        map(res => !!res)
      );
  }

  fetchCertificates(): Observable<Certificate[]> {
    return this.http.get<Certificate[]>(`${API_URL}/system/config/certs`);
  }

  deleteCertificate(name: string): Observable<boolean> {
    return this.http
      .delete<boolean>(`${API_URL}/system/config/certs`, {
        body: JSON.stringify({ name }),
      })
      .pipe(
        catchError(() => of(false)),
        map(res => !!res)
      );
  }

  uploadCertificate(file: File): Observable<boolean> {
    const formData: FormData = new FormData();
    formData.append('file', file, file.name);
    return this.http
      .post<boolean>(`${API_URL}/system/config/certs`, formData)
      .pipe(map(() => true));
  }

  /**
   * Downloads the ZIP file of a test run.
   *
   * @param name What to name the file, without `.zip`, e.g.
   *     `delta_03-din-cpu_1.2.2_compliant_22_jun_2023_9:20`. If it is empty,
   *     the file is named as the server response names it, or `report.zip`.
   */
  downloadZip(url: string, profile: string, name: string) {
    this.http
      .post(url, JSON.stringify({ profile }), {
        responseType: 'blob',
        observe: 'response',
      })
      .subscribe(response => {
        const fileName = name
          ? `${name}.zip`
          : getFileName(response.headers.get('Content-Disposition')) ||
            'report.zip';

        const blob = new Blob([response.body as BlobPart], {
          type: 'application/zip',
        });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.target = '_blank';
        link.download = toSafeFileName(fileName);
        link.dispatchEvent(new MouseEvent('click'));
      });
  }

  fetchProfilesFormat(): Observable<ProfileFormat[]> {
    return this.http.get<ProfileFormat[]>(`${API_URL}/profiles/format`);
  }

  fetchQuestionnaireFormat(): Observable<QuestionFormat[]> {
    return this.http.get<QuestionFormat[]>(`${API_URL}/devices/format`);
  }

  saveProfile(profile: Profile): Observable<boolean> {
    return this.http
      .post<boolean>(`${API_URL}/profiles`, JSON.stringify(profile))
      .pipe(
        catchError(() => of(false)),
        map(res => !!res)
      );
  }
}
