# Citas para historias

Convierte la cita de un libro en una imagen vertical (1080 × 1920) para compartirla como historia.

- Tres estilos: portada, subrayado y solo texto.
- Búsqueda de portadas en [Open Library](https://openlibrary.org), o una foto tuya.
- Foto de fondo con encuadre y oscurecido.
- El borrador y las fotos se guardan solo en tu navegador.

## Archivos

- `index.html`: la estructura de la página.
- `styles.css`: los estilos.
- `app.js`: el dibujo de la imagen, la búsqueda de portadas y el botón de compartir.

## Usarla en tu computadora

No hay nada que instalar ni compilar. Desde esta carpeta:

```
python3 -m http.server 8000
```

Abre http://localhost:8000.

## Ponerla en línea con GitHub Pages

1. En **Settings > Pages**, elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`.
2. Abre la dirección que te da GitHub en Safari y elige **Compartir > Agregar a inicio**.

El botón de compartir necesita HTTPS, que GitHub Pages ya incluye. Una página web no puede abrir directamente el editor de historias de Instagram: abre el menú de compartir y ahí eliges la app.
