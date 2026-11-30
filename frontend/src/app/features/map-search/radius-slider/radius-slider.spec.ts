import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RadiusSlider } from './radius-slider';

describe('RadiusSlider', () => {
  let fixture: ComponentFixture<RadiusSlider>;
  let emitted: number[];

  async function render(value: number) {
    fixture = TestBed.createComponent(RadiusSlider);
    fixture.componentRef.setInput('value', value);
    emitted = [];
    fixture.componentInstance.valueChange.subscribe((v) => emitted.push(v));
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const thumb = () => el().querySelector<HTMLInputElement>('input[type="range"]')!;
  const shown = () => el().querySelector('.head strong')!.textContent!.trim();
  const move = async (index: number, type: 'input' | 'change') => {
    thumb().value = String(index);
    thumb().dispatchEvent(new Event(type));
    await fixture.whenStable();
  };

  it('maps the current radius to its stop on the slider', async () => {
    await render(10);

    expect(thumb().value).toBe('3');
    expect(thumb().max).toBe('6');
    expect(shown()).toBe('10 km');
    expect(el().querySelector('.scale')!.textContent).toContain('1 km');
    expect(el().querySelector('.scale')!.textContent).toContain('50 km');
  });

  it('previews while dragging and emits only when released', async () => {
    await render(10);

    await move(5, 'input');
    expect(shown()).toBe('25 km');
    expect(emitted).toEqual([]);

    await move(6, 'change');
    expect(shown()).toBe('50 km');
    expect(emitted).toEqual([50]);
  });

  it('does not emit when released on the current radius', async () => {
    await render(5);

    await move(2, 'change');

    expect(emitted).toEqual([]);
  });
});
