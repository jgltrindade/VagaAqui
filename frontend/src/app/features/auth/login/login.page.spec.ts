import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthUser } from '../../../core/models/auth.model';
import { signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { DemoInfo, DemoService } from '../../../core/services/demo.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let auth: { login: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.spyOn>;

  const company: AuthUser = { id: 1, email: 'rh@empresa.com', role: 'Company', displayName: 'Padaria' };

  const demoInfo: DemoInfo = {
    enabled: true,
    resetHour: 4,
    accounts: [
      { role: 'Candidate', label: 'Candidata de exemplo', email: 'ana@vagaaqui.test', password: 'Demo@2026' },
      { role: 'Company', label: 'Empresa de exemplo', email: 'padaria@vagaaqui.test', password: 'Demo@2026' },
    ],
  };

  async function render(inputs: Record<string, string> = {}, demo: DemoInfo = { enabled: false, resetHour: null, accounts: [] }) {
    auth = { login: vi.fn() };
    const info = signal(demo);
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: { success: vi.fn(), info: vi.fn(), error: vi.fn() } },
        {
          provide: DemoService,
          useValue: { info, enabled: () => info().enabled, notice: () => 'Os dados são fictícios e restaurados todo dia às 4h.' },
        },
      ],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPage);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    await fixture.whenStable();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const type = (selector: string, value: string) => {
    const input = el().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('does not call the API when the form is empty', async () => {
    await render();
    await submit();

    expect(auth.login).not.toHaveBeenCalled();
    expect(el().textContent).toContain('Campo obrigatório.');
  });

  it('logs in and goes to the dashboard of the profile', async () => {
    await render();
    auth.login.mockReturnValue(of(company));
    type('input[formcontrolname=email]', 'rh@empresa.com');
    type('input[formcontrolname=password]', 'Senha123');

    await submit();

    expect(auth.login).toHaveBeenCalledWith({ email: 'rh@empresa.com', password: 'Senha123' });
    expect(navigate).toHaveBeenCalledWith('/empresa');
  });

  it('returns to a safe internal returnUrl but ignores external ones', async () => {
    await render({ returnUrl: '//site-malicioso.com' });
    auth.login.mockReturnValue(of(company));
    type('input[formcontrolname=email]', 'rh@empresa.com');
    type('input[formcontrolname=password]', 'Senha123');

    await submit();

    expect(navigate).toHaveBeenCalledWith('/empresa');
  });

  it('shows the API error message on invalid credentials', async () => {
    await render();
    auth.login.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401, error: { detail: 'E-mail ou senha inválidos.' } })),
    );
    type('input[formcontrolname=email]', 'rh@empresa.com');
    type('input[formcontrolname=password]', 'errada123');

    await submit();

    expect(el().querySelector('[role=alert]')?.textContent).toContain('E-mail ou senha inválidos.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('explains an expired session', async () => {
    await render({ sessao: 'expirada' });
    expect(el().textContent).toContain('Sua sessão expirou');
  });

  it('offers forgot-password and no sample accounts outside the demo', async () => {
    await render();

    expect(el().querySelector('.demo')).toBeNull();
    expect(el().textContent).toContain('Esqueci minha senha');
  });

  it('in the demo, signs in with a sample account in one click and hides forgot-password', async () => {
    await render({}, demoInfo);
    auth.login.mockReturnValue(of(company));

    expect(el().querySelector('.demo')!.textContent).toContain('restaurados todo dia às 4h');
    expect(el().textContent).not.toContain('Esqueci minha senha');

    const buttons = [...el().querySelectorAll<HTMLButtonElement>('.demo button')];
    expect(buttons.map((b) => b.textContent!.trim())).toEqual(['person Candidata de exemplo', 'storefront Empresa de exemplo']);
    buttons[1].click();
    await fixture.whenStable();

    expect(auth.login).toHaveBeenCalledWith({ email: 'padaria@vagaaqui.test', password: 'Demo@2026' });
    expect(navigate).toHaveBeenCalledWith('/empresa');
  });
});
