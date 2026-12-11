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
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ESCAPE, TAB } from '@angular/cdk/keycodes';
import { SearchComponent } from './search.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import {
  DateRange,
  FilterItem,
  FilterName,
  FilterTitle,
  Filters,
} from '../../../../model/filters';

/** Dispatches a keydown like the browser does; CDK key managers read `keyCode`. */
function pressKey(
  target: Element,
  key: string,
  keyCode: number
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    keyCode,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}

describe('SearchComponent', () => {
  let component: SearchComponent;
  let fixture: ComponentFixture<SearchComponent>;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchComponent, BrowserAnimationsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Active filters & labels', () => {
    it('should return empty list when no filters are active', () => {
      component.filters = new Filters();
      expect(component.getActiveFilters()).toEqual([]);
      expect(component.hasActiveFilters()).toBeFalse();
    });

    it('should return empty list when filters is null or undefined', () => {
      component.filters = null as unknown as Filters;
      expect(component.getActiveFilters()).toEqual([]);
      expect(component.hasActiveFilters()).toBeFalse();
    });

    it('should return active filter items when filters are set', () => {
      component.filters = {
        deviceInfo: 'Pixel',
        deviceFirmware: '1.0',
        assessmentType: 'Pilot',
        results: ['Compliant'],
        dateRange: { start: '10/01/2024', end: '10/05/2024' },
        quickSearch: ['test'],
        location: 'Data Center',
        linuxEnv: 'Ubuntu 24.04',
        pythonVersion: '3.11',
        kernel: '6.8.0',
      };

      const active = component.getActiveFilters();
      expect(active.length).toBe(10);
      expect(component.hasActiveFilters()).toBeTrue();
    });

    describe('isFilterActive', () => {
      it('should return false when filterOpened is false', () => {
        component.filterOpened = false;
        component.activeFilter = 'deviceInfo';
        expect(component.isFilterActive('deviceInfo')).toBeFalse();
      });

      it('should return false when activeFilter is empty', () => {
        component.filterOpened = true;
        component.activeFilter = '';
        expect(component.isFilterActive('deviceInfo')).toBeFalse();
      });

      it('should return false when activeFilter does not match key', () => {
        component.filterOpened = true;
        component.activeFilter = 'deviceFirmware';
        expect(component.isFilterActive('deviceInfo')).toBeFalse();
      });

      it('should return true when filterOpened is true and activeFilter matches key', () => {
        component.filterOpened = true;
        component.activeFilter = 'deviceInfo';
        expect(component.isFilterActive('deviceInfo')).toBeTrue();
      });

      it('should return false when search query is applied already but category is not in active state', () => {
        component.filters = {
          ...new Filters(),
          deviceInfo: 'Pixel',
        };
        component.filterOpened = false;
        component.activeFilter = '';
        expect(component.isFilterActive('deviceInfo')).toBeFalse();

        component.filterOpened = true;
        component.activeFilter = 'deviceFirmware';
        expect(component.isFilterActive('deviceInfo')).toBeFalse();
        expect(component.isFilterActive('deviceFirmware')).toBeTrue();
      });

      it('should handle Started and dateRange aliases correctly', () => {
        component.filterOpened = true;
        component.activeFilter = FilterName.Started;
        expect(component.isFilterActive(FilterName.DateRange)).toBeTrue();
        expect(component.isFilterActive(FilterName.Started)).toBeTrue();

        component.activeFilter = FilterName.DateRange;
        expect(component.isFilterActive(FilterName.Started)).toBeTrue();
        expect(component.isFilterActive(FilterName.DateRange)).toBeTrue();
      });
    });

    it('should format chip labels correctly for all filter types', () => {
      expect(
        component.getFilterChipLabel(FilterName.QuickSearch, 'query')
      ).toBe('search: "query"');
      expect(
        component.getFilterChipLabel(FilterName.DeviceInfo, 'Device A')
      ).toBe('Device: Device A');
      expect(
        component.getFilterChipLabel(FilterName.DeviceFirmware, 'v2.1')
      ).toBe('Firmware: v2.1');
      expect(
        component.getFilterChipLabel(
          FilterName.AssessmentType,
          'Pilot Assessment'
        )
      ).toBe('Assessment type: Pilot Assessment');
      expect(
        component.getFilterChipLabel(FilterName.Location, 'Building 1')
      ).toBe('Location: Building 1');
      expect(component.getFilterChipLabel(FilterName.LinuxEnv, 'Ubuntu')).toBe(
        'Linux Environment: Ubuntu'
      );
      expect(
        component.getFilterChipLabel(FilterName.PythonVersion, '3.11')
      ).toBe('Python Version: 3.11');
      expect(component.getFilterChipLabel(FilterName.Kernel, 'Linux 6.8')).toBe(
        'Kernel: Linux 6.8'
      );
      expect(
        component.getFilterChipLabel(FilterName.DateRange, {
          start: '01/01/2024',
          end: '01/10/2024',
        })
      ).toBe('Started: 01/01/2024 - 01/10/2024');
      expect(
        component.getFilterChipLabel(FilterName.Started, {
          start: '01/01/2024',
          end: '',
        })
      ).toBe('Started: 01/01/2024');
      expect(
        component.getFilterChipLabel(
          FilterName.DateRange,
          '01/01/2024 - 01/10/2024'
        )
      ).toBe('Started: 01/01/2024 - 01/10/2024');
      expect(
        component.getFilterChipLabel(FilterName.Results, [
          'Compliant',
          'Non-compliant',
        ])
      ).toBe('Result: Compliant, Non-compliant');
      expect(component.getFilterChipLabel('unknownKey', 'sampleValue')).toBe(
        'sampleValue'
      );
    });

    it('should correctly evaluate isValueEmpty', () => {
      expect(component.isValueEmpty('')).toBeTrue();
      expect(component.isValueEmpty([])).toBeTrue();
      expect(component.isValueEmpty(null)).toBeTrue();
      expect(component.isValueEmpty(undefined as unknown as string)).toBeTrue();
      expect(component.isValueEmpty(new DateRange())).toBeTrue();
      expect(component.isValueEmpty({ start: '', end: '' })).toBeTrue();

      expect(component.isValueEmpty('value')).toBeFalse();
      expect(component.isValueEmpty(['value'])).toBeFalse();
      expect(
        component.isValueEmpty({ start: '01/01/2024', end: '01/10/2024' })
      ).toBeFalse();
      const dateRange = new DateRange();
      dateRange.start = '01/01/2024';
      expect(component.isValueEmpty(dateRange)).toBeFalse();
    });

    it('should generate accessible labels', () => {
      expect(component.getChipAriaLabel(FilterName.QuickSearch, 'test')).toBe(
        'Filter: search: "test"'
      );
      expect(
        component.getRemoveFilterAriaLabel(FilterName.DeviceInfo, 'Pixel')
      ).toBe('Clear filter: Device: Pixel');
    });
  });

  describe('Filter removal & clearing', () => {
    let mockFilters: Filters;

    beforeEach(() => {
      mockFilters = {
        deviceInfo: 'Pixel',
        deviceFirmware: '1.0',
        assessmentType: 'Pilot',
        results: ['Compliant'],
        dateRange: { start: '10/01/2024', end: '10/05/2024' },
        quickSearch: ['test'],
        location: 'DC-1',
        linuxEnv: 'Ubuntu',
        pythonVersion: '3.11',
        kernel: '6.8',
      };
      component.filters = { ...mockFilters };
    });

    it('should remove deviceInfo filter and handle event', () => {
      spyOn(component.filterCleared, 'emit');
      const event = new MouseEvent('click');
      spyOn(event, 'preventDefault');
      spyOn(event, 'stopPropagation');

      component.removeFilter(FilterName.DeviceInfo, event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(event.stopPropagation).toHaveBeenCalled();
      expect(component.filters.deviceInfo).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove deviceFirmware filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.DeviceFirmware);

      expect(component.filters.deviceFirmware).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove assessmentType filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.AssessmentType);

      expect(component.filters.assessmentType).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove results filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.Results);

      expect(component.filters.results).toEqual([]);
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove dateRange filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.DateRange);

      expect(component.filters.dateRange).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove started filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.Started);

      expect(component.filters.dateRange).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove quickSearch filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.QuickSearch);

      expect(component.filters.quickSearch).toEqual([]);
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove specific quickSearch chip when value is provided', () => {
      component.filters.quickSearch = ['first', 'second', 'third'];
      spyOn(component.filterCleared, 'emit');

      component.removeFilter(FilterName.QuickSearch, undefined, 'second');

      expect(component.filters.quickSearch).toEqual(['first', 'third']);
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove location filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.Location);

      expect(component.filters.location).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove linuxEnv filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.LinuxEnv);

      expect(component.filters.linuxEnv).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove pythonVersion filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.PythonVersion);

      expect(component.filters.pythonVersion).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should remove kernel filter', () => {
      spyOn(component.filterCleared, 'emit');
      component.removeFilter(FilterName.Kernel);

      expect(component.filters.kernel).toBe('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });

    it('should clear all filters on clearAll and handle event', () => {
      spyOn(component.filterCleared, 'emit');
      spyOn(component.searchQueryChanged, 'emit');
      component.inputValue = 'some text';

      const event = new MouseEvent('click');
      spyOn(event, 'preventDefault');
      spyOn(event, 'stopPropagation');

      component.clearAll(event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(event.stopPropagation).toHaveBeenCalled();
      expect(component.inputValue).toBe('');
      expect(component.filters.deviceInfo).toBe('');
      expect(component.filters.deviceFirmware).toBe('');
      expect(component.filters.assessmentType).toBe('');
      expect(component.filters.results).toEqual([]);
      expect(component.filters.dateRange).toBe('');
      expect(component.filters.quickSearch).toEqual([]);
      expect(component.filters.location).toBe('');
      expect(component.filters.linuxEnv).toBe('');
      expect(component.filters.pythonVersion).toBe('');
      expect(component.filters.kernel).toBe('');
      expect(component.searchQueryChanged.emit).toHaveBeenCalledWith('');
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
    });
  });

  describe('Input handling', () => {
    it('should update inputValue on input change', () => {
      const event = {
        target: { value: 'my search' },
      } as unknown as Event;

      component.onInputChange(event);
      expect(component.inputValue).toBe('my search');
    });

    it('should add search chip on Enter and clear input', () => {
      spyOn(component.filterCleared, 'emit');
      spyOn(component.searchQueryChanged, 'emit');
      component.inputValue = '  Raspberry Pi  ';

      const event = new KeyboardEvent('keydown', { key: 'Enter' });
      spyOn(event, 'preventDefault');

      component.onEnter(event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(component.filters.quickSearch).toEqual(['Raspberry Pi']);
      expect(component.searchQueryChanged.emit).toHaveBeenCalledWith(
        'Raspberry Pi'
      );
      expect(component.filterCleared.emit).toHaveBeenCalledWith(
        component.filters
      );
      expect(component.inputValue).toBe('');
    });

    it('should add multiple search chips on subsequent Enters without replacing previous chip', () => {
      spyOn(component.filterCleared, 'emit');
      const event = new KeyboardEvent('keydown', { key: 'Enter' });

      component.inputValue = 'first';
      component.onEnter(event);

      expect(component.filters.quickSearch).toEqual(['first']);

      component.inputValue = 'second';
      component.onEnter(event);

      expect(component.filters.quickSearch).toEqual(['first', 'second']);

      const active = component.getActiveFilters();
      const searchChips = active.filter(
        item => item.key === FilterName.QuickSearch
      );
      expect(searchChips.length).toBe(2);
      expect(searchChips[0].value).toBe('first');
      expect(searchChips[1].value).toBe('second');
    });

    it('should not add duplicate search chip if identical query is entered', () => {
      component.filters.quickSearch = ['first'];
      component.inputValue = 'first';
      const event = new KeyboardEvent('keydown', { key: 'Enter' });
      component.onEnter(event);

      expect(component.filters.quickSearch).toEqual(['first']);
      expect(component.inputValue).toBe('');
    });

    it('should not add search chip on Enter if input is empty or whitespace', () => {
      spyOn(component.filterCleared, 'emit');
      spyOn(component.searchQueryChanged, 'emit');
      component.inputValue = '   ';

      const event = new KeyboardEvent('keydown', { key: 'Enter' });
      component.onEnter(event);

      expect(component.searchQueryChanged.emit).not.toHaveBeenCalled();
      expect(component.filterCleared.emit).not.toHaveBeenCalled();
    });

    it('should remove last filter on Backspace when input is empty', () => {
      component.filters = {
        deviceInfo: 'Pixel',
        deviceFirmware: '1.0',
        assessmentType: '',
        results: [],
        dateRange: '',
        quickSearch: [],
        location: '',
        linuxEnv: '',
        pythonVersion: '',
        kernel: '',
      };
      component.inputValue = '';
      spyOn(component, 'removeFilter');

      component.onBackspace();

      expect(component.removeFilter).toHaveBeenCalledWith('deviceFirmware');
    });

    it('should remove last quickSearch chip on Backspace when multiple exist', () => {
      component.filters = {
        ...new Filters(),
        quickSearch: ['first', 'second'],
      };
      component.inputValue = '';
      spyOn(component, 'removeFilter').and.callThrough();

      component.onBackspace();

      expect(component.filters.quickSearch).toEqual(['first']);
    });

    it('should not remove last filter on Backspace when no active filters', () => {
      component.filters = new Filters();
      component.inputValue = '';
      spyOn(component, 'removeFilter');

      component.onBackspace();

      expect(component.removeFilter).not.toHaveBeenCalled();
    });

    it('should not remove last filter on Backspace if input is not empty', () => {
      component.filters = {
        deviceInfo: 'Pixel',
        deviceFirmware: '',
        assessmentType: '',
        results: [],
        dateRange: '',
        quickSearch: [],
        location: '',
        linuxEnv: '',
        pythonVersion: '',
        kernel: '',
      };
      component.inputValue = 'abc';
      spyOn(component, 'removeFilter');

      component.onBackspace();

      expect(component.removeFilter).not.toHaveBeenCalled();
    });

    it('should focus search input on focusInput()', () => {
      const inputEl = component.searchInput()?.nativeElement;
      if (inputEl) {
        spyOn(inputEl, 'focus');
        component.focusInput();
        expect(inputEl.focus).toHaveBeenCalled();
      }
    });
  });

  describe('Filter menu & dialog opening', () => {
    it('should emit emitOpenFilter on openFilterMenu for all menu items', () => {
      spyOn(component.emitOpenFilter, 'emit');
      component.filterMenuItems.forEach(item => {
        const button = document.createElement('button');
        const event = {
          currentTarget: button,
          preventDefault: jasmine.createSpy('preventDefault'),
          stopPropagation: jasmine.createSpy('stopPropagation'),
        } as unknown as Event;

        component.openFilterMenu(item.name, item.title, event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(event.stopPropagation).toHaveBeenCalled();
        expect(component.emitOpenFilter.emit).toHaveBeenCalledWith(
          jasmine.objectContaining({
            filter: item.name,
            title: item.title,
            filterOpened: component.filterOpened,
          })
        );
      });
    });

    it('should find closest menu panel if present', () => {
      spyOn(component.emitOpenFilter, 'emit');
      const menuPanel = document.createElement('div');
      menuPanel.classList.add('search-filter-menu');
      const button = document.createElement('button');
      menuPanel.appendChild(button);
      document.body.appendChild(menuPanel);

      const event = {
        currentTarget: button,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      } as unknown as Event;

      component.openFilterMenu(FilterName.Started, FilterTitle.Started, event);

      expect(component.emitOpenFilter.emit).toHaveBeenCalled();
      document.body.removeChild(menuPanel);
    });
  });

  describe('"Filter reports" menu button (WAI-ARIA menu button pattern)', () => {
    let filterButton: HTMLButtonElement;

    /** Opens the filter menu the way users do: by activating "Filter reports". */
    async function openMenu(): Promise<HTMLElement> {
      filterButton.click();
      fixture.detectChanges();
      await fixture.whenStable();
      return document.querySelector(
        '.search-filter-menu[role="menu"]'
      ) as HTMLElement;
    }

    /** The menu item that opens the filter with the given visible name. */
    function menuItem(name: FilterItem): HTMLElement {
      return Array.from(
        document.querySelectorAll<HTMLElement>(
          '.search-filter-menu [role="menuitem"]'
        )
      ).find(
        item =>
          item.querySelector('.mat-mdc-menu-item-text')?.textContent?.trim() ===
          name
      ) as HTMLElement;
    }

    beforeEach(() => {
      filterButton = compiled.querySelector(
        '.filter-button'
      ) as HTMLButtonElement;
    });

    it('should report the menu state on the "Filter reports" button itself', async () => {
      expect(filterButton.getAttribute('aria-haspopup')).toBe('menu');
      expect(filterButton.getAttribute('aria-expanded')).toBe('false');
      expect(filterButton.hasAttribute('aria-controls'))
        .withContext('no reference to a missing menu')
        .toBeFalse();

      const menu = await openMenu();

      expect(filterButton.getAttribute('aria-expanded')).toBe('true');
      expect(filterButton.getAttribute('aria-controls')).toBe(menu.id);
    });

    it('should not split the menu trigger onto an element hidden from assistive technology', () => {
      const triggers = compiled.querySelectorAll('.mat-mdc-menu-trigger');

      expect(triggers.length).toBe(1);
      expect(triggers[0]).toBe(filterButton);
      expect(
        compiled.querySelector(
          '[aria-hidden="true"]:is([aria-haspopup], [aria-expanded], [aria-controls])'
        )
      )
        .withContext('a popup trigger that screen readers cannot perceive')
        .toBeNull();
    });

    it('should close the menu on Escape and return focus to "Filter reports"', async () => {
      const menu = await openMenu();
      expect(filterButton.classList)
        .withContext('shown as pressed while the menu is open')
        .toContain('active');

      pressKey(menu, 'Escape', ESCAPE);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(document.querySelector('[role="menu"]')).toBeNull();
      expect(filterButton.getAttribute('aria-expanded')).toBe('false');
      expect(filterButton.classList).not.toContain('active');
      expect(document.activeElement).toBe(filterButton);
    });

    it('should close the menu on Tab and return focus to "Filter reports", so that focus moves on from it', async () => {
      await openMenu();

      const event = pressKey(menuItem(FilterItem.Started), 'Tab', TAB);
      fixture.detectChanges();

      expect(filterButton.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement)
        .withContext('the browser moves focus on from "Filter reports"')
        .toBe(filterButton);
      expect(event.defaultPrevented)
        .withContext('Tab keeps its default action')
        .toBeFalse();
    });

    it('should close the menu when a filter is chosen, so that it never stays open behind the filter dialog', async () => {
      const emitSpy = spyOn(component.emitOpenFilter, 'emit');
      await openMenu();

      menuItem(FilterItem.DeviceInfo).click();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(emitSpy).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({
          filter: FilterName.DeviceInfo,
          title: FilterTitle.DeviceInfo,
        })
      );
      expect(document.querySelector('[role="menu"]')).toBeNull();
      expect(filterButton.getAttribute('aria-expanded')).toBe('false');
      expect(filterButton.hasAttribute('aria-controls'))
        .withContext('no reference to the closed menu')
        .toBeFalse();
    });

    it('should move focus to "Filter reports" before the filter dialog opens, so that the dialog returns focus there', async () => {
      const focusedWhenDialogOpens: (Element | null)[] = [];
      spyOn(component.emitOpenFilter, 'emit').and.callFake(() => {
        focusedWhenDialogOpens.push(document.activeElement);
      });
      await openMenu();
      const deviceItem = menuItem(FilterItem.DeviceInfo);
      deviceItem.focus(); // Reached with the arrow keys.

      deviceItem.click(); // Enter on a menu item clicks it.

      expect(focusedWhenDialogOpens)
        .withContext(
          'MatDialog returns focus to the element focused when it opens'
        )
        .toEqual([filterButton]);
    });
  });

  describe('DOM rendering', () => {
    it('should render search input and filter button', () => {
      const input = compiled.querySelector('.search-input');
      const filterBtn = compiled.querySelector('.filter-button');

      expect(input).toBeTruthy();
      expect(filterBtn).toBeTruthy();
    });

    it('should highlight filter button with active class when menu is opened', () => {
      component.filters = new Filters();
      component.filterOpened = false;
      component.isMenuOpened = false;
      fixture.detectChanges();

      const filterBtn = compiled.querySelector('.filter-button');
      expect(filterBtn?.classList.contains('active')).toBeFalse();

      component.isMenuOpened = true;
      fixture.detectChanges();

      expect(filterBtn?.classList.contains('active')).toBeTrue();
    });

    it('should not highlight filter button when menu is closed even if filters are active', () => {
      component.filters = {
        ...new Filters(),
        deviceInfo: 'Pixel',
      };
      component.filterOpened = true;
      component.isMenuOpened = false;
      fixture.detectChanges();

      const filterBtn = compiled.querySelector('.filter-button');
      expect(filterBtn?.classList.contains('active')).toBeFalse();
    });

    it('should render filter chips when filters are present', () => {
      component.filters = {
        deviceInfo: 'Pixel',
        deviceFirmware: '',
        assessmentType: '',
        results: ['Compliant'],
        dateRange: '',
        quickSearch: ['test'],
        location: '',
        linuxEnv: '',
        pythonVersion: '',
        kernel: '',
      };
      fixture.detectChanges();

      const chips = compiled.querySelectorAll('.filter-chip');
      expect(chips.length).toBe(3);
    });

    it('should render multiple search chips and remove only clicked chip from DOM', () => {
      component.filters = {
        ...new Filters(),
        quickSearch: ['apple', 'banana'],
      };
      fixture.detectChanges();

      let chips = compiled.querySelectorAll('.filter-chip');
      expect(chips.length).toBe(2);
      expect(chips[0].textContent).toContain('search: "apple"');
      expect(chips[1].textContent).toContain('search: "banana"');

      spyOn(component, 'removeFilter').and.callThrough();
      const firstRemoveBtn = chips[0].querySelector(
        '.filter-chip-remove'
      ) as HTMLButtonElement;
      firstRemoveBtn.click();

      expect(component.removeFilter).toHaveBeenCalledWith(
        FilterName.QuickSearch,
        jasmine.any(MouseEvent),
        'apple'
      );
      expect(component.filters.quickSearch).toEqual(['banana']);

      fixture.detectChanges();
      chips = compiled.querySelectorAll('.filter-chip');
      expect(chips.length).toBe(1);
      expect(chips[0].textContent).toContain('search: "banana"');
    });

    it('should render clear button when filters or input value are present', () => {
      component.filters = new Filters();
      component.inputValue = '';
      fixture.detectChanges();
      expect(compiled.querySelector('.clear-button')).toBeNull();

      component.inputValue = 'abc';
      fixture.detectChanges();
      const clearBtn = compiled.querySelector('.clear-button');
      expect(clearBtn).toBeTruthy();
      expect(clearBtn?.textContent?.trim()).toBe('Clear all');
    });

    it('should trigger removeFilter on chip remove button click, enter, space', () => {
      component.filters = {
        deviceInfo: 'Pixel',
        deviceFirmware: '',
        assessmentType: '',
        results: [],
        dateRange: '',
        quickSearch: [],
        location: '',
        linuxEnv: '',
        pythonVersion: '',
        kernel: '',
      };
      fixture.detectChanges();

      spyOn(component, 'removeFilter');
      const removeBtn = compiled.querySelector(
        '.filter-chip-remove'
      ) as HTMLButtonElement;
      expect(removeBtn).toBeTruthy();

      removeBtn.click();
      expect(component.removeFilter).toHaveBeenCalledWith(
        'deviceInfo',
        jasmine.any(MouseEvent)
      );

      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
      removeBtn.dispatchEvent(enterEvent);
      expect(component.removeFilter).toHaveBeenCalled();

      const spaceEvent = new KeyboardEvent('keydown', { key: ' ' });
      removeBtn.dispatchEvent(spaceEvent);
      expect(component.removeFilter).toHaveBeenCalled();
    });
  });

  describe('focus after removing filters (WCAG 2.4.3)', () => {
    beforeEach(() => {
      component.filters = {
        ...new Filters(),
        quickSearch: ['test'],
        deviceInfo: 'Pixel',
        kernel: '6.8',
      };
      fixture.detectChanges();
    });

    /** The remove button of the chip with the given visible label. */
    function removeButtonOf(label: string): HTMLButtonElement {
      return compiled.querySelector(
        `.filter-chip-remove[aria-label='Clear filter: ${label}']`
      ) as HTMLButtonElement;
    }

    /** Accessible name of the focused element, else its tag name, e.g. "BODY". */
    function focusedName(): string | undefined {
      const focused = document.activeElement;
      return focused?.getAttribute('aria-label') ?? focused?.tagName;
    }

    it('should move focus to the next chip when a chip is removed', () => {
      removeButtonOf('Device: Pixel').focus();

      removeButtonOf('Device: Pixel').click();
      fixture.detectChanges();

      expect(removeButtonOf('Device: Pixel')).toBeNull();
      expect(focusedName()).toBe('Clear filter: Kernel: 6.8');
    });

    it('should move focus to the previous chip when the last chip is removed with Enter', () => {
      const button = removeButtonOf('Kernel: 6.8');
      button.focus();

      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      fixture.detectChanges();

      expect(removeButtonOf('Kernel: 6.8')).toBeNull();
      expect(focusedName()).toBe('Clear filter: Device: Pixel');
    });

    it('should move focus to the next chip when a search chip is removed with Space', () => {
      const button = removeButtonOf('search: "test"');
      button.focus();

      button.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
      fixture.detectChanges();

      expect(removeButtonOf('search: "test"')).toBeNull();
      expect(focusedName()).toBe('Clear filter: Device: Pixel');
    });

    it('should move focus to the search input when the only chip is removed', () => {
      component.filters = { ...new Filters(), kernel: '6.8' };
      fixture.detectChanges();
      removeButtonOf('Kernel: 6.8').focus();

      removeButtonOf('Kernel: 6.8').click();
      fixture.detectChanges();

      expect(compiled.querySelector('.filter-chip')).toBeNull();
      expect(focusedName()).toBe('Search reports');
    });

    it('should move focus to the search input when all filters are cleared', () => {
      const clearButton = compiled.querySelector(
        '.clear-button'
      ) as HTMLButtonElement;
      clearButton.focus();

      clearButton.click();
      fixture.detectChanges();

      expect(compiled.querySelector('.clear-button')).toBeNull();
      expect(focusedName()).toBe('Search reports');
    });

    it('should keep focus in the search input when Backspace removes the last chip', () => {
      const input = compiled.querySelector('.search-input') as HTMLInputElement;
      input.focus();

      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
      fixture.detectChanges();

      expect(removeButtonOf('Kernel: 6.8')).toBeNull();
      expect(document.activeElement).toBe(input);
    });

    it('should not move focus when the removed chip does not have it', () => {
      const input = compiled.querySelector('.search-input') as HTMLInputElement;
      input.focus();

      // A click that does not focus the button, as in Safari.
      removeButtonOf('Device: Pixel').click();
      fixture.detectChanges();

      expect(removeButtonOf('Device: Pixel')).toBeNull();
      expect(document.activeElement).toBe(input);
    });
  });

  describe('filter change messages (WCAG 4.1.3)', () => {
    beforeEach(() => {
      component.filters = { ...new Filters(), kernel: '6.8' };
      fixture.detectChanges();
    });

    /** Types `query` into the search input and presses Enter. */
    function addSearch(query: string): void {
      const input = compiled.querySelector('.search-input') as HTMLInputElement;
      input.value = query;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      fixture.detectChanges();
    }

    /** Records the outputs of a filter change, in the order they emit. */
    function recordOutputs(): string[] {
      const outputs: string[] = [];
      component.filterCleared.subscribe(() => outputs.push('filters'));
      component.filterChanged.subscribe(message => outputs.push(message));
      return outputs;
    }

    it('should report a removed chip once it has emitted the filters without it', () => {
      const outputs = recordOutputs();

      (
        compiled.querySelector('.filter-chip-remove') as HTMLButtonElement
      ).click();

      expect(outputs).toEqual(['filters', 'Filter removed: Kernel: 6.8']);
    });

    it('should report a search added with Enter once it has emitted the filters with it', () => {
      const outputs = recordOutputs();

      addSearch('Pixel');

      expect(outputs).toEqual(['filters', 'Filter added: search: "Pixel"']);
    });

    it('should report "All filters cleared" once it has emitted the empty filters', () => {
      const outputs = recordOutputs();

      (compiled.querySelector('.clear-button') as HTMLButtonElement).click();

      expect(outputs).toEqual(['filters', 'All filters cleared']);
    });

    it('should leave announcing filter changes to its parent, which knows how many reports match', () => {
      // `LiveAnnouncer` drops a message when another follows within 100ms, so
      // a message of its own would cancel the one of its parent.
      const announce = spyOn(TestBed.inject(LiveAnnouncer), 'announce');

      (
        compiled.querySelector('.filter-chip-remove') as HTMLButtonElement
      ).click();
      fixture.detectChanges();
      addSearch('Pixel');
      (compiled.querySelector('.clear-button') as HTMLButtonElement).click();

      expect(announce).not.toHaveBeenCalled();
    });
  });
});
