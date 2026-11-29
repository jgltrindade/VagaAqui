import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { GeoPoint } from '../models/company.model';

/** Localização atual do navegador (Geolocation API), sempre mediante autorização do usuário. */
@Injectable({ providedIn: 'root' })
export class GeolocationService {
  get isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'geolocation' in navigator;
  }

  current(): Observable<GeoPoint> {
    return new Observable<GeoPoint>((subscriber) => {
      if (!this.isSupported) {
        subscriber.error(new Error('Seu navegador não permite obter a localização. Busque por um endereço ou clique no mapa.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          subscriber.next({ latitude: position.coords.latitude, longitude: position.coords.longitude });
          subscriber.complete();
        },
        (error) => subscriber.error(new Error(geolocationMessage(error.code))),
        { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
      );
    });
  }
}

export function geolocationMessage(code: number): string {
  switch (code) {
    case 1: // PERMISSION_DENIED
      return 'Você não autorizou o acesso à localização. Libere a permissão no navegador ou busque por um endereço.';
    case 2: // POSITION_UNAVAILABLE
      return 'Não foi possível determinar sua localização agora. Busque por um endereço ou clique no mapa.';
    case 3: // TIMEOUT
      return 'A localização demorou demais para responder. Tente novamente ou busque por um endereço.';
    default:
      return 'Não foi possível obter sua localização.';
  }
}
