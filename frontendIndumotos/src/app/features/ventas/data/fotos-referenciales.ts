const archivos: Readonly<Record<string, string>> = {
  "RONCO ELECTRICA|FLEX 8.0|NEGRO": "flex8-negro.png",
  "RONCO ELECTRICA|CITY 5,0|GRIS": "city5-gris.png",
  "RONCO ELECTRICA|HICK 1.3|NEGRO AMARILLO": "hick13-amarillo.png",
  "RONCO ELECTRICA|HICK 1.3|NEGRO ROJO": "hick13-rojo.png",
  "RONCO|FLEX 8.0|ROJO": "flex8-rojo.png",
  "RONCO|FLEX 10.0|NEGRO": "flex10-negro.png",
  "RONCO|HICK 1.3|NEGRO ROJO": "hick13-rojo.png",
  "RONCO|HICK 1.3|NEGRO AMARILLO": "hick13-amarillo.png",
  "RONCO ELECTRY|FLEX 5.0|ROJO": "flex5-rojo.png",
  "RONCO ELECTRY|FLEX 5.0|NEGRO": "flex5-negro.png",
  "RONCO ELECTRY|HICK 1.3|NEGRO ROJO": "hick13-rojo.png",
  "RONCO ELECTRY|HICK 1.3|NEGRO AMARILLO": "hick13-amarillo.png",
  "RONCO ELECTRY|FLEX 10.0|NEGRO": "flex10-negro.png",
  "RONCO|X-PLORER 200X|ROJO BLANCO": "xplorer200-rojoblanco.png",
  "RONCO|X-PLORER 250V|ROJO": "xplorer250-rojo.png",
  "RONCO|TR 150TERRA|PLATA VERDE": "tr150terra-plataverde.png",
  "RONCO|TR 150RX|ROJO": "tr150rx-rojo.png",
  "RONCO|TR 150RX|NEGRO": "tr150rx-negro.png",
  "RONCO|TR 150ZX|NEGRO ROJO": "tr150zx-negrorojo.png",
  "RONCO|TR 150ZX|BLANCO ROJO": "tr150zx-blancorojo.png",
  "RONCO|VOLTRA 200R|NEGRO ROJO": "voltra200-negrorojo.png",
  "RONCO|VOLTRA 200R|NEGRO VERDE": "voltra200-negroverde.png"
};

export function fotoReferencial(marca: string, modelo: string, color: string): string {
  const clave = [marca, modelo, color].map(valor => valor.trim().toUpperCase()).join('|');
  const archivo = archivos[clave];
  return archivo ? '/motos-referenciales/' + archivo : '';
}
