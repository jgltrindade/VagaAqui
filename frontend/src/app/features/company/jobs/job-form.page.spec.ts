import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { JobService } from '../../../core/services/job.service';
import { NotificationService } from '../../../core/services/notification.service';
import { CompanyService } from '../company.service';
import { JobFormPage, salaryRangeValidator } from './job-form.page';

const establishment = { id: 5, name: 'Loja Centro', neighborhood: 'Centro', city: 'Florianópolis' };

describe('salaryRangeValidator', () => {
  const group = (min: number | null, max: number | null) =>
    new FormGroup({ salaryMin: new FormControl(min), salaryMax: new FormControl(max) }, { validators: salaryRangeValidator });

  it('accepts empty or ordered ranges and rejects min > max', () => {
    expect(group(null, null).valid).toBe(true);
    expect(group(2000, null).valid).toBe(true);
    expect(group(2000, 3000).valid).toBe(true);
    expect(group(3000, 2000).hasError('salaryRange')).toBe(true);
  });
});

describe('JobFormPage', () => {
  let fixture: ComponentFixture<JobFormPage>;
  let jobs: { getCategories: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; changeStatus: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render(establishments = [establishment]) {
    jobs = {
      getCategories: vi.fn().mockReturnValue(of([{ id: 2, name: 'Atendimento ao Cliente', slug: 'atendimento', icon: 'x' }])),
      create: vi.fn(),
      changeStatus: vi.fn(),
      get: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [JobFormPage],
      providers: [
        provideRouter([]),
        { provide: JobService, useValue: jobs },
        { provide: CompanyService, useValue: { getEstablishments: () => of(establishments) } },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(JobFormPage);
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  // Acesso ao formulário protegido para preencher selects do Material sem abrir overlays.
  const form = () => (fixture.componentInstance as unknown as { form: FormGroup }).form;
  const fillValid = () =>
    form().patchValue({
      title: 'Atendente',
      categoryId: 2,
      description: 'Descrição',
      responsibilities: 'Atender',
      requirements: 'Ensino médio',
      contractType: 'Clt',
      experienceLevel: 'NoExperience',
      workSchedule: '44h',
      salaryMin: 1800,
      salaryMax: 2200,
    });
  const button = (text: string) =>
    [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text))!;

  it('asks for an establishment when the company has none', async () => {
    await render([]);
    expect(el().textContent).toContain('Cadastre um estabelecimento primeiro');
    expect(el().querySelector('form')).toBeNull();
  });

  it('preselects the only establishment', async () => {
    await render();
    expect(form().get('establishmentId')!.value).toBe(5);
  });

  it('saves as draft without publishing', async () => {
    await render();
    jobs.create.mockReturnValue(of({ id: 9, status: 'Draft' }));
    fillValid();

    button('Salvar rascunho').click();
    await fixture.whenStable();

    expect(jobs.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Atendente', establishmentId: 5, desirableRequirements: null }));
    expect(jobs.changeStatus).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/empresa/vagas');
  });

  it('saves and publishes in sequence', async () => {
    await render();
    jobs.create.mockReturnValue(of({ id: 9, status: 'Draft' }));
    jobs.changeStatus.mockReturnValue(of({ id: 9, status: 'Published' }));
    fillValid();

    button('Salvar e publicar').click();
    await fixture.whenStable();

    expect(jobs.changeStatus).toHaveBeenCalledWith(9, 'Published');
  });

  it('blocks invalid salary range locally', async () => {
    await render();
    fillValid();
    form().patchValue({ salaryMin: 5000, salaryMax: 1000 });

    button('Salvar rascunho').click();
    await fixture.whenStable();

    expect(jobs.create).not.toHaveBeenCalled();
    expect(el().textContent).toContain('O salário mínimo não pode ser maior que o máximo.');
  });

  it('keeps the draft and shows the reason when publishing is refused', async () => {
    await render();
    jobs.create.mockReturnValue(of({ id: 9, status: 'Draft' }));
    jobs.changeStatus.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 422, error: { detail: 'A data limite para candidatura já passou.' } })),
    );
    fillValid();

    button('Salvar e publicar').click();
    await fixture.whenStable();

    expect(el().querySelector('[role=alert]')?.textContent).toContain('A data limite para candidatura já passou.');
    expect(navigate).not.toHaveBeenCalled();
  });
});
