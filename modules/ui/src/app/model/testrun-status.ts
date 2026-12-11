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
import { Device } from './device';

interface TestRun {
  version: string;
}

export interface HostInfo {
  location?: string | null;
  linux_env?: string | null;
  python_version?: string | null;
}

export interface TestrunReport {
  testrun: TestRun;
  device: IDevice;
  host?: HostInfo | null;
  status: StatusOfTestrun;
  result: ResultOfTestrun;
  started: string;
  finished: string;
  report: string;
  export: string;
  folder_name: string;
  delete: string;
}

export type TestReportsList = TestrunReport[];

export interface TestrunStatus {
  mac_addr: string | null;
  status: StatusOfTestrun;
  result?: ResultOfTestrun;
  description?: string;
  device: IDevice;
  started: string | null;
  finished: string | null;
  tests?: TestsResponse;
  report: string;
  export: string;
  tags: string[] | null;
}

export interface HistoryTestrun extends TestrunReport {
  deviceFirmware: string;
  deviceInfo: string;
  testResult: string;
  program: string;
  duration: string;
}

export interface TestsData {
  total?: number;
  results?: IResult[];
}

export type TestsResponse = TestsData | IResult[];

export interface IDevice extends Device {
  firmware: string;
}

export interface IResult {
  name: string;
  description: string;
  result: string;
  recommendations?: string[];
  /**
   * What the test found. The API sends an empty list, not an empty string,
   * when a test has no details, e.g. for the error results of a test module
   * that ended without results. Read it with `getResultDetails()`.
   */
  details?: string | string[] | null;
  required_result: RequiredResult;
}

/**
 * Details of a test result as display text: trimmed, with the entries of a
 * list joined by "; " as in the report. Empty when there are no details to
 * show, e.g. for `[]`, `null`, or whitespace only.
 */
export function getResultDetails(result: IResult): string {
  const { details } = result;
  const entries = Array.isArray(details) ? details : [details];
  return entries
    .filter((entry): entry is string => typeof entry === 'string')
    .map(entry => entry.trim())
    .filter(entry => entry !== '')
    .join('; ');
}

export enum RequiredResult {
  Informational = 'Informational',
  Required = 'Required',
  RequiredIfApplicable = 'Required if Applicable',
}

export enum ResultOfTestrun {
  Compliant = 'Compliant', // used for Completed
  NonCompliant = 'Non-Compliant', // used for Completed
}

export enum StatusOfTestrun {
  InProgress = 'In Progress',
  WaitingForDevice = 'Waiting for Device',
  Cancelled = 'Cancelled',
  Cancelling = 'Cancelling',
  Stopping = 'Stopping',
  Failed = 'Failed',
  CompliantLimited = 'Compliant (Limited)',
  CompliantHigh = 'Compliant (High)',
  SmartReady = 'Smart Ready',
  Idle = 'Idle',
  Monitoring = 'Monitoring',
  Starting = 'Starting',
  Error = 'Error',
  Validating = 'Validating Network',
  Complete = 'Complete', // device qualification
  Proceed = 'Proceed', // pilot assessment
  DoNotProceed = 'Do Not Proceed', // pilot assessment
}

export enum StatusOfTestResult {
  Compliant = 'Compliant', // device supports feature
  CompliantLimited = 'Compliant (Limited)',
  CompliantHigh = 'Compliant (High)',
  SmartReady = 'Smart Ready',
  NonCompliant = 'Non-Compliant', // device does not support feature but feature is required
  NotDetected = 'Feature Not Detected',
  NotStarted = 'Not Started',
  InProgress = 'In Progress',
  Error = 'Error', // test failed to run
  Info = 'Informational', // nice to know information, not necessarily compliant/non-compliant,
  Skipped = 'Skipped',
  Disabled = 'Disabled',
}

export interface StatusResultClassName {
  green: boolean;
  red: boolean;
  blue: boolean;
  cyan: boolean;
  grey: boolean;
}

export const IDLE_STATUS = {
  status: StatusOfTestrun.Idle,
  device: {} as IDevice,
  started: null,
  finished: null,
  report: '',
  export: '',
  mac_addr: '',
  tests: {
    total: 0,
    results: [],
  },
  tags: [],
} as TestrunStatus;
