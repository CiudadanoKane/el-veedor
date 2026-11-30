import { describe, it, expect } from 'vitest'
import { limpiarNombre, limpiarTexto } from './textoVisible'

describe('limpiarNombre', () => {
  it('quita símbolos pegados al nombre', () => {
    expect(limpiarNombre('GOBERNACION DEL HUILA*')).toBe('Gobernacion del Huila')
    expect(limpiarNombre('DEPARTAMENTO DEL ATLANTICO**')).toBe('Departamento del Atlantico')
    expect(limpiarNombre('DEPARTAMENTO DE ANTIOQUIA//')).toBe('Departamento de Antioquia')
    expect(limpiarNombre('DIRECCIÓN GENERAL DE SANIDAD MILITAR+')).toBe('Dirección General de Sanidad Militar')
    expect(limpiarNombre('SECRETARIA DISTRITAL DEL HABITAT-')).toBe('Secretaria Distrital del Habitat')
    expect(limpiarNombre('(Secretaría Distrital de Integración Social)')).toBe('Secretaría Distrital de Integración Social')
  })

  it('quita el punto final de una palabra, no el de una sigla', () => {
    expect(limpiarNombre('EMPRESA DE SERVICIOS PÚBLICOS.')).toBe('Empresa de Servicios Públicos')
    expect(limpiarNombre('CONSTRUCTORA XYZ S.A.S..')).toBe('Constructora XYZ S.A.S.')
    expect(limpiarNombre('INVERSIONES ABC S.A.')).toBe('Inversiones Abc S.A.')
    expect(limpiarNombre('SERVICIOS INTEGRALES LTDA.')).toBe('Servicios Integrales Ltda.')
  })

  it('quita un dígito pegado al final, no uno separado', () => {
    expect(limpiarNombre('USPEC1')).toBe('USPEC')
    expect(limpiarNombre('ESE HOSPITAL LAURA PERDOMO DE GARCIA2')).toBe('ESE Hospital Laura Perdomo de Garcia')
    expect(limpiarNombre('JUZGADO 1')).toBe('Juzgado 1')
  })

  it('junta espacios dobles', () => {
    expect(limpiarNombre('CONSORCIO YDN  ARN')).toBe('Consorcio YDN Arn')
  })

  it('no toca nombres limpios', () => {
    expect(limpiarNombre('Fe y Alegría')).toBe('Fe y Alegría')
    expect(limpiarNombre('Corporacion de Ciencia y Tecnologia')).toBe('Corporacion de Ciencia y Tecnologia')
  })

  it('pasa los nombres en mayúsculas a mayúscula inicial, con siglas intactas', () => {
    expect(limpiarNombre('ICBF REGIONAL TOLIMA')).toBe('ICBF Regional Tolima')
    expect(limpiarNombre('DISTRITO ESPECIAL INDUSTRIAL Y PORTUARIO DE BARRANQUILLA'))
      .toBe('Distrito Especial Industrial y Portuario de Barranquilla')
    expect(limpiarNombre('ANTIOQUIA - ALCALDÍA MUNICIPIO DE ITAGÜÍ')).toBe('Antioquia - Alcaldía Municipio de Itagüí')
    expect(limpiarNombre('CONSTRUCTORA SUMAS Y RESTAS S.A.S')).toBe('Constructora Sumas y Restas S.A.S')
    expect(limpiarNombre('BOGOTÁ D.C. - SECRETARÍA DE SALUD')).toBe('Bogotá D.C. - Secretaría de Salud')
    expect(limpiarNombre('UNION TEMPORAL INTEGRACION LOGISTICA ELECTORAL 2026'))
      .toBe('Union Temporal Integracion Logistica Electoral 2026')
    expect(limpiarNombre('DE LA CRUZ INGENIERIA SAS')).toBe('De la Cruz Ingenieria SAS')
    expect(limpiarNombre('CLUB DEPORTIVO PFC LAS PALMAS')).toBe('Club Deportivo PFC Las Palmas')
    expect(limpiarNombre('SECRETARIA DE LA MUJER')).toBe('Secretaria de la Mujer')
  })
})

describe('limpiarTexto', () => {
  it('devuelve la coma que la exportación cambió por punto y coma', () => {
    expect(limpiarTexto('MEJORAMIENTO DE 2;65 KM DE VIA')).toBe('MEJORAMIENTO DE 2,65 KM DE VIA')
    expect(limpiarTexto('San Martín; Cesar')).toBe('San Martín, Cesar')
    expect(limpiarTexto('MEJORAMIENTO;MANTENIMIENTO')).toBe('MEJORAMIENTO, MANTENIMIENTO')
  })

  it('recupera las tildes de SECOP I', () => {
    expect(limpiarTexto('PRESTACIoN DE SERVICIOS')).toBe('PRESTACIÓN DE SERVICIOS')
    expect(limpiarTexto('CONTADOR PuBLICO')).toBe('CONTADOR PÚBLICO')
    expect(limpiarTexto('BOYACa')).toBe('BOYACÁ')
    expect(limpiarTexto('ESPAnA')).toBe('ESPAÑA')
  })

  it('no toca palabras normales', () => {
    expect(limpiarTexto('Prestar servicios De apoyo a La gestión')).toBe('Prestar servicios De apoyo a La gestión')
    expect(limpiarTexto('Contrato No. 123')).toBe('Contrato No. 123')
    expect(limpiarTexto('Convenio con MinTIC y las IPSs')).toBe('Convenio con MinTIC y las IPSs')
  })
})
