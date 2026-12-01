import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UploadFileDto } from './upload-file.dto';

/** Reproduit le ValidationPipe : transformation puis validation. */
async function check(body: Record<string, unknown>) {
  const dto = plainToInstance(UploadFileDto, body);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, errors: errors.map((error) => error.property) };
}

describe('UploadFileDto (US01)', () => {
  it('applique 7 jours et aucun mot de passe quand les champs sont absents', async () => {
    const { dto, errors } = await check({});
    expect(errors).toEqual([]);
    expect(dto.expiresInDays).toBe(7);
    expect(dto.password).toBeUndefined();
  });

  it('traite les champs vides du formulaire comme absents', async () => {
    const { dto, errors } = await check({ expiresInDays: '', password: '' });
    expect(errors).toEqual([]);
    expect(dto.expiresInDays).toBe(7);
    expect(dto.password).toBeUndefined();
  });

  it('convertit la durée reçue en texte (multipart) en nombre', async () => {
    const { dto, errors } = await check({
      expiresInDays: '3',
      password: 'secret',
    });
    expect(errors).toEqual([]);
    expect(dto.expiresInDays).toBe(3);
    expect(dto.password).toBe('secret');
  });

  it.each(['0', '8', '2.5', 'abc', '-1'])(
    'refuse la durée « %s »',
    async (expiresInDays) => {
      const { errors } = await check({ expiresInDays });
      expect(errors).toEqual(['expiresInDays']);
    },
  );

  it('refuse un mot de passe de moins de 6 caractères', async () => {
    const { errors } = await check({ password: '12345' });
    expect(errors).toEqual(['password']);
  });

  it('refuse un champ inconnu', async () => {
    const { errors } = await check({ ownerId: 'quelqu-un-d-autre' });
    expect(errors).toEqual(['ownerId']);
  });
});
