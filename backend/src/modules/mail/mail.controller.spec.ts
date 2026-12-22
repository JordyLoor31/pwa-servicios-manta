import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, jest } from '@jest/globals';
import { MailController } from './mail.controller';

describe('MailController Gmail OAuth setup endpoints', () => {
  function crearControlador(enabled: string | undefined) {
    const configService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'GMAIL_SETUP_ENABLED') return enabled;
        if (key === 'GOOGLE_CLIENT_ID') return 'client-id';
        return undefined;
      }),
    };
    return new MailController(configService as unknown as ConfigService);
  }

  it.each([undefined, 'false', 'True', '1'])(
    'hides the auth URL unless GMAIL_SETUP_ENABLED is exactly true (%s)',
    (enabled) => {
      expect(() => crearControlador(enabled).authUrl()).toThrow(NotFoundException);
    },
  );

  it.each([undefined, 'false', 'True', '1'])(
    'hides the callback unless GMAIL_SETUP_ENABLED is exactly true (%s)',
    async (enabled) => {
      await expect(crearControlador(enabled).callback('authorization-code')).rejects.toThrow(
        NotFoundException,
      );
    },
  );

  it('returns the OAuth URL when setup is enabled', () => {
    const result = crearControlador('true').authUrl();

    expect(result.url).toContain('accounts.google.com/o/oauth2/v2/auth');
  });

  it('continues callback validation when setup is enabled', async () => {
    await expect(crearControlador('true').callback()).rejects.toThrow(BadRequestException);
  });
});
