import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/theme/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  /** Se crea al iniciar para aplicar el tema y seguir los cambios del sistema en todas las pantallas. */
  private readonly theme = inject(ThemeService);
}
