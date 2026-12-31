import { ChangeDetectionStrategy, Component, Injector, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { DemoService } from '../../../core/services/demo.service';

/** Explica as limitações da demonstração. Aberto pelo selo "Demonstração" do cabeçalho. */
@Component({
  selector: 'va-demo-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>Esta é uma demonstração</h2>
    <mat-dialog-content>
      <p>O VagaAqui é um projeto de portfólio. As empresas, vagas e pessoas mostradas aqui são fictícias.</p>
      @if (demo.simulated()) {
        <ul>
          <li>
            <mat-icon aria-hidden="true">cloud_off</mat-icon>
            <span><strong>Sem servidor.</strong> A API é simulada no navegador. O projeto completo usa .NET e MySQL.</span>
          </li>
          <li>
            <mat-icon aria-hidden="true">devices</mat-icon>
            <span><strong>Só neste navegador.</strong> O que você fizer não aparece para outras pessoas e é apagado depois de alguns dias.</span>
          </li>
          <li>
            <mat-icon aria-hidden="true">person_add</mat-icon>
            <span><strong>Contas de teste.</strong> Não use e-mail nem senha reais: a senha não é guardada, e qualquer uma funciona nas contas que você criar.</span>
          </li>
          <li>
            <mat-icon aria-hidden="true">upload_file</mat-icon>
            <span><strong>Arquivos temporários.</strong> Currículo e logotipo enviados somem ao recarregar a página.</span>
          </li>
          <li>
            <mat-icon aria-hidden="true">location_on</mat-icon>
            <span><strong>Só a Grande Florianópolis.</strong> A busca de endereços conhece apenas os bairros dos dados de exemplo.</span>
          </li>
          <li>
            <mat-icon aria-hidden="true">mail</mat-icon>
            <span><strong>Sem e-mails.</strong> Nenhuma mensagem é enviada, e não há recuperação de senha.</span>
          </li>
        </ul>
      } @else {
        <p>{{ demo.notice() }} Não use dados pessoais reais.</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <a mat-button href="https://github.com/jgltrindade/VagaAqui" target="_blank" rel="noopener">Código no GitHub</a>
      <button mat-flat-button mat-dialog-close type="button">Entendi</button>
    </mat-dialog-actions>
  `,
  styles: `
    p { margin: 0; color: var(--mat-sys-on-surface-variant); }
    p + p { margin-top: 12px; }
    ul { display: grid; gap: 14px; margin: 18px 0 0; padding: 0; list-style: none; }
    li { display: flex; gap: 12px; color: var(--mat-sys-on-surface-variant); }
    li mat-icon { flex: none; color: var(--va-brand-primary); }
    strong { color: var(--va-brand-ink); }
  `,
})
export class DemoDialog {
  protected readonly demo = inject(DemoService);
}

export function openDemoDialog(injector: Injector): void {
  injector.get(MatDialog).open(DemoDialog, { width: '520px', autoFocus: 'dialog' });
}
