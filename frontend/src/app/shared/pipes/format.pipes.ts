import { Pipe, PipeTransform } from '@angular/core';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const KM = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** "R$ 2.000 – R$ 2.500", "A partir de R$ 2.000", "Até R$ 2.500" ou "Salário a combinar". */
export function formatSalary(min: number | null | undefined, max: number | null | undefined): string {
  if (min != null && max != null) {
    return min === max ? BRL.format(min) : `${BRL.format(min)} – ${BRL.format(max)}`;
  }
  if (min != null) {
    return `A partir de ${BRL.format(min)}`;
  }
  if (max != null) {
    return `Até ${BRL.format(max)}`;
  }
  return 'Salário a combinar';
}

/** "850 m" abaixo de 1 km; "2,4 km" acima. */
export function formatDistance(km: number | null | undefined): string {
  if (km == null) {
    return '';
  }
  return km < 1 ? `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m` : `${KM.format(km)} km`;
}

/** "hoje", "ontem", "há 3 dias", "há 2 semanas", "há 1 mês". */
export function formatRelativeDate(iso: string | null | undefined, now = new Date()): string {
  if (!iso) {
    return '';
  }
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? 'há 1 semana' : `há ${weeks} semanas`;
  }
  const months = Math.floor(days / 30);
  return months === 1 ? 'há 1 mês' : `há ${months} meses`;
}

@Pipe({ name: 'salary' })
export class SalaryPipe implements PipeTransform {
  transform(min: number | null | undefined, max: number | null | undefined): string {
    return formatSalary(min, max);
  }
}

@Pipe({ name: 'distance' })
export class DistancePipe implements PipeTransform {
  transform(km: number | null | undefined): string {
    return formatDistance(km);
  }
}

@Pipe({ name: 'relativeDate' })
export class RelativeDatePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    return formatRelativeDate(iso);
  }
}

/** Escapa texto para inserção segura em HTML montado manualmente (popups do Leaflet). */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
