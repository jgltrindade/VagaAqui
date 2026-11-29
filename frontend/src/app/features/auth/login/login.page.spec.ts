import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthUser } from '../../../core/models/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let auth: { login: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.spyOn>;

  const company: AuthUser = { id: 1, email: 'rh@empresa.com', role: 'Company', displayName: 'Padaria' };

  async function render(inputs: Record<string, string> = {}) {
    auth = { login: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: { success: vi.fn(), info: vi.fn(), error: vi.fn() } },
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
});
