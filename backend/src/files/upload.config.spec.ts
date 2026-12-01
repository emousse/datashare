import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { Request } from 'express';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StorageService } from '../storage/storage.service';
import { MAX_FILE_SIZE_BYTES } from './files.constants';
import {
  createUploadOptions,
  FORBIDDEN_TYPE_MESSAGE,
  hasForbiddenExtension,
} from './upload.config';

describe('hasForbiddenExtension', () => {
  it.each([
    'installeur.exe',
    'PROGRAMME.EXE',
    'script.sh',
    'macro.vbs',
    'app.jar',
    'rapport.pdf.exe', // double extension : seule la dernière compte
  ])('refuse « %s »', (name) => {
    expect(hasForbiddenExtension(name)).toBe(true);
  });

  it.each([
    'rapport.pdf',
    'photo.JPG',
    'archive.zip',
    'Makefile', // sans extension
    'exe.pdf', // « exe » dans le nom, pas en extension
    '.bashrc',
  ])('accepte « %s »', (name) => {
    expect(hasForbiddenExtension(name)).toBe(false);
  });
});

describe('createUploadOptions', () => {
  // diskStorage crée le dossier dès sa configuration : on lui donne un
  // dossier temporaire réel.
  const storage = {
    directory: join(tmpdir(), 'datashare-upload-config'),
    generateKey: jest.fn(() => '3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a'),
  } as unknown as StorageService;
  const options = createUploadOptions(storage);
  const request = {} as Request;
  const file = (originalname: string) =>
    ({ originalname }) as Express.Multer.File;

  it('limite à un seul fichier de 1 Go maximum', () => {
    expect(options.limits).toEqual({ fileSize: MAX_FILE_SIZE_BYTES, files: 1 });
    expect(MAX_FILE_SIZE_BYTES).toBe(1_073_741_824);
  });

  it('lit les noms de fichiers en UTF-8 (accents)', () => {
    expect(options.defParamCharset).toBe('utf8');
  });

  it('accepte un fichier autorisé', () => {
    const callback = jest.fn();
    options.fileFilter!(request, file('rapport.pdf'), callback);
    expect(callback).toHaveBeenCalledWith(null, true);
  });

  it('refuse une extension interdite avec une erreur 415', () => {
    const callback = jest.fn();
    options.fileFilter!(request, file('virus.exe'), callback);
    expect(callback).toHaveBeenCalledWith(
      new UnsupportedMediaTypeException(FORBIDDEN_TYPE_MESSAGE),
      false,
    );
  });
});
