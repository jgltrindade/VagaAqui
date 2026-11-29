import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { RegisterPage } from './register.page';

describe('RegisterPage', () => {
  let fixture: ComponentFixture<RegisterPage>;
  let auth: { register: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render(inputs: Record<string, string> = {}) {
    auth = { register: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: { success: vi.fn(), info: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(RegisterPage);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const type = (name: string, value: string) => {
    const input = el().querySelector<HTMLInputElement>(`input[formcontrolname=${name}]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  const chooseCompany = async () => {
    el().querySelectorAll<HTMLButtonElement>('mat-button-toggle button')[1].click();
    await fixture.whenStable();
  };
  const fillCredentials = (password = 'Senha123', confirmation = password) => {
    type('email', 'contato@padaria.com.br');
    type('password', password);
    type('confirmPassword', confirmation);
  };

  it('registers a candidate with only the candidate fields', async () => {
    await render();
    auth.register.mockReturnValue(of({ id: 1, email: 'x', role: 'Candidate', displayName: 'Ana' }));
    type('fullName', '  Ana Souza ');
    fillCredentials();

    await submit();

    expect(auth.register).toHaveBeenCalledWith({
      role: 'Candidate',
      email: 'contato@padaria.com.br',
      password: 'Senha123',
      fullName: 'Ana Souza',
    });
    expect(navigate).toHaveBeenCalledWith('/candidato');
  });

  it('switches to company fields and requires legal and trade names', async () => {
    await render();
    await chooseCompany();

    expect(el().querySelector('input[formcontrolname=fullName]')).toBeNull();
    fillCredentials();
    await submit();
    expect(auth.register).not.toHaveBeenCalled();

    auth.register.mockReturnValue(of({ id: 2, email: 'x', role: 'Company', displayName: 'Padaria' }));
    type('tradeName', 'Padaria Pão Quente');
    type('legalName', 'Pão Quente Alimentos Ltda');
    await submit();

    expect(auth.register).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'Company', tradeName: 'Padaria Pão Quente', legalName: 'Pão Quente Alimentos Ltda' }),
    );
    expect(auth.register.mock.calls[0][0]).not.toHaveProperty('fullName');
    expect(navigate).toHaveBeenCalledWith('/empresa');
  });

  it('preselects company when opened with ?perfil=empresa', async () => {
    await render({ perfil: 'empresa' });
    expect(el().querySelector('input[formcontrolname=tradeName]')).not.toBeNull();
  });

  it('validates password policy and confirmation locally', async () => {
    await render();
    type('fullName', 'Ana');
    fillCredentials('semnumero', 'diferente1');

    await submit();

    expect(auth.register).not.toHaveBeenCalled();
    expect(el().textContent).toContain('pelo menos uma letra e um número');
    expect(el().textContent).toContain('As senhas não conferem.');
  });

  it('shows the conflict message when the e-mail already exists', async () => {
    await render();
    auth.register.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { detail: 'Já existe uma conta cadastrada com este e-mail.' } })),
    );
    type('fullName', 'Ana');
    fillCredentials();

    await submit();

    expect(el().querySelector('[role=alert]')?.textContent).toContain('Já existe uma conta cadastrada');
  });

  it('shows server-side field errors on the matching field', async () => {
    await render();
    auth.register.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { Email: ['Informe um e-mail válido.'] } } })),
    );
    type('fullName', 'Ana');
    fillCredentials();

    await submit();

    expect(el().querySelector('mat-error')?.textContent).toContain('Informe um e-mail válido.');
  });
});
