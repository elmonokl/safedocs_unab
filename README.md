# SafeDocs

Plataforma web para compartir, descargar y auditar documentos académicos. Incluye frontend en React/Vite y API en Node/Express con MongoDB.

## Tecnologías
- Backend: Node.js, Express, MongoDB/Mongoose, Multer
- Frontend: React (Vite), Tailwind, Context API
- Auth: JWT

## Puesta en marcha rápida
1) Backend: `cd safedocs-backend && npm install && npm start`
2) Frontend: `cd safedocs-frontend && npm install && npm run dev`

## API principal (resumen funcional)
- `POST /api/auth/register` – crear cuenta (@unab.cl), devuelve token
- `POST /api/auth/login` – inicio de sesión, devuelve token
- `GET /api/auth/verify` – valida token y retorna usuario
- `DELETE /api/auth/account` – elimina cuenta y registra auditoría

- `POST /api/documents/upload` – subir documento (propio)
- `POST /api/documents/official/upload` – subir documento oficial (prof/admin)
- `GET /api/documents` – lista documentos públicos
- `GET /api/documents/official` – lista documentos oficiales
- `GET /api/documents/:id` – detalle y descarga (`/:id/download`)
- `PUT /api/documents/:id` – actualizar documento propio
- `DELETE /api/documents/:id` – eliminar documento propio (auditoría)
- `POST /api/documents/:id/share` – generar enlace público (token)
- `POST /api/documents/:id/share-friends` – compartir con amigos
- `POST /api/documents/:id/favorite` / `DELETE ...` – gestionar favoritos

- `GET /api/friends` – lista amigos; `/search`, `/request`, `/requests/*` para solicitudes
- `GET /api/notifications` – notificaciones; `/read-all`, `/:id/read`, `/:id` delete

- `GET /api/admin/stats` – métricas (usuarios totales, docs, oficiales)
- `GET /api/admin/users` – lista usuarios; `PUT /users/:userId/role` cambia rol; `PUT /users/:userId/status` activa/desactiva; `DELETE /documents/:documentId` elimina documento como admin (auditoría)
- `GET /api/admin/audit` – auditoría de bajas y eliminaciones por admin

- `GET /api/audit/all` – registro completo (estudiantes ven eventos no-admin; profesores/admin ven todo)
- `GET /api/audit/stats` – resumen de acciones

### Detalle por grupo
**Auth**
- `POST /api/auth/register` Crea usuario @unab.cl y token.
- `POST /api/auth/login` Login y token.
- `GET /api/auth/verify` Valida token, retorna usuario.
- `PUT /api/auth/profile` Actualiza perfil.
- `PUT /api/auth/change-password` Cambia contraseña.
- `DELETE /api/auth/account` Elimina cuenta propia (audita).

**Documentos**
- `POST /api/documents/upload` Sube documento personal.
- `POST /api/documents/official/upload` Sube documento oficial (prof/admin).
- `GET /api/documents` Lista públicos; `/official` lista oficiales.
- `GET /api/documents/:id` Detalle; `/:id/download` descarga.
- `PUT /api/documents/:id` Actualiza propio.
- `DELETE /api/documents/:id` Elimina propio (audita).
- `POST /api/documents/:id/share` Genera link público (token).
- `POST /api/documents/:id/share-friends` Comparte con amigos.
- `POST/DELETE /api/documents/:id/favorite` Gestiona favoritos.

**Amigos**
- `GET /api/friends` Lista amigos.
- `GET /api/friends/search` Buscar usuarios.
- `POST /api/friends/request` Enviar solicitud; `/requests/accept` aceptar; `/requests/reject` rechazar.

**Notificaciones**
- `GET /api/notifications` Ver notificaciones.
- `PATCH /api/notifications/read-all` Marcar todas.
- `PATCH /api/notifications/:id/read` Marcar una.
- `DELETE /api/notifications/:id` Eliminar.

**Admin**
- `GET /api/admin/stats` Métricas (usuarios, docs, oficiales).
- `GET /api/admin/users` Lista usuarios (paginado, filtro rol/search).
- `PUT /api/admin/users/:userId/role` Cambia rol.
- `PUT /api/admin/users/:userId/status` Activa/desactiva.
- `DELETE /api/admin/users/:userId` Elimina usuario (limpia docs/amigos y audita).
- `GET /api/admin/documents/reported` Documentos reportados.
- `DELETE /api/admin/documents/:documentId` Elimina documento (audita).
- `GET /api/admin/audit` Auditoría de bajas/eliminaciones admin.

**Auditoría**
- `GET /api/audit/all` Registro completo (admin/prof ven todo; estudiantes no ven acciones de admin).
- `GET /api/audit/stats` Estadísticas de acciones.

## Auditoría
- Se registran subidas, descargas, vistas, actualizaciones, favoritos, compartidos.
- Eliminación de cuenta registra `account_delete` y las eliminaciones de sus documentos.
- Acciones de admin se marcan y sólo las ven admin/profesor; estudiantes ven el resto.

## Panel de administración (frontend)
- Estadísticas: usuarios totales, documentos totales, documentos oficiales, descargas y roles.
- Usuarios: cambiar rol (student/professor/admin) y activar/desactivar.
- Documentos: ver reportados y eliminar (se audita).
- Auditoría: bajas de cuenta y documentos eliminados por admins.

## Roles
- Student: documentos propios, descargas, compartir, favoritos.
- Professor: todo lo anterior + subir oficiales.
- Admin: gestión de usuarios, documentos, oficiales, auditoría completa.
- Super_admin: mismos permisos de admin (rol reservado).

## Notas
- Email debe ser institucional (@unab.cl).
- Tamaño archivos: hasta 10MB; tipos: PDF/DOC/DOCX/TXT/PPT/PPTX.
- JWT en header `Authorization: Bearer <token>`.
