import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({
    secret: 'test',
    signOptions: { expiresIn: 60 },
  });
  const guard = new JwtAuthGuard(jwt);

  function contextFor(authorization?: string) {
    const request = { headers: { authorization } } as AuthenticatedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as ExecutionContext;
    return { request, context };
  }

  it("accepte un JWT valide et attache l'utilisateur à la requête", async () => {
    const token = await jwt.signAsync({
      sub: 'u1',
      email: 'lisa@datashare.fr',
    });
    const { request, context } = contextFor(`Bearer ${token}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'u1', email: 'lisa@datashare.fr' });
  });

  it.each([
    ['absent', undefined],
    ['sans le préfixe Bearer', 'abc.def.ghi'],
    ['mal formé', 'Bearer pas-un-jwt'],
  ])('refuse un en-tête %s (401)', async (_cas, header) => {
    const { context } = contextFor(header);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refuse un JWT signé avec un autre secret (401)', async () => {
    const forged = await new JwtService({ secret: 'pirate' }).signAsync({
      sub: 'u1',
      email: 'lisa@datashare.fr',
    });
    const { context } = contextFor(`Bearer ${forged}`);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refuse un JWT expiré (401)', async () => {
    const expired = await jwt.signAsync(
      { sub: 'u1', email: 'lisa@datashare.fr' },
      { expiresIn: -10 },
    );
    const { context } = contextFor(`Bearer ${expired}`);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
