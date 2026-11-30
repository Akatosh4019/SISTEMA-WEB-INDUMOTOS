export interface Pedido {id:number;motocicletaId:number;marca:string;modelo:string;color:string;chasis:string;mecanico:string;estado:string;observacion:string;solicitante:string;fecha:string;reposicionId:number|null;actualizadoEn:string;vistoPor:string|null;vistoEn:string|null}
export interface EventoArmado { estado: string; actor: string; motivo: string; fecha: string; }
