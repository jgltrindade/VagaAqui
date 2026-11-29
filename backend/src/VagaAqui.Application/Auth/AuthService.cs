using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Application.Auth;

public sealed class AuthService(
    IAppDbContext db,
    IPasswordHasher passwordHasher,
    ITokenService tokenService,
    IEmailSender emailSender,
    IOptions<AppUrlsOptions> urlOptions,
    TimeProvider timeProvider,
    ILogger<AuthService> logger) : IAuthService
{
    private const string InvalidCredentialsMessage = "E-mail ou senha inválidos.";
    private const string InvalidResetLinkMessage = "O link de redefinição é inválido ou expirou. Solicite um novo.";

    /// <summary>Hash usado para gastar o mesmo tempo quando o e-mail não existe (evita enumeração por tempo de resposta).</summary>
    private static string? _dummyHash;

    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken)
    {
        var email = NormalizeEmail(request.Email);
        if (await db.Users.AnyAsync(u => u.Email == email, cancellationToken))
        {
            throw new ConflictException("Já existe uma conta cadastrada com este e-mail.");
        }

        var user = new User
        {
            Email = email,
            PasswordHash = passwordHasher.Hash(request.Password),
            Role = request.Role ?? throw new ValidationException(nameof(request.Role), "Informe o tipo de conta."),
            LastLoginAt = UtcNow(),
        };

        if (user.Role == UserRole.Candidate)
        {
            user.Candidate = new Candidate { FullName = request.FullName!.Trim() };
        }
        else
        {
            user.Company = new Company { LegalName = request.LegalName!.Trim(), TradeName = request.TradeName!.Trim() };
        }

        db.Users.Add(user);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Cadastro simultâneo com o mesmo e-mail: o índice único do banco garante a regra.
            if (await db.Users.AsNoTracking().AnyAsync(u => u.Email == email, cancellationToken))
            {
                throw new ConflictException("Já existe uma conta cadastrada com este e-mail.");
            }

            throw;
        }

        logger.LogInformation("Nova conta {Role} cadastrada (usuário {UserId}).", user.Role, user.Id);
        return CreateAuthResponse(user);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var email = NormalizeEmail(request.Email);
        var user = await db.Users
            .Include(u => u.Candidate)
            .Include(u => u.Company)
            .SingleOrDefaultAsync(u => u.Email == email, cancellationToken);

        if (user is null)
        {
            passwordHasher.Verify(_dummyHash ??= passwordHasher.Hash(Guid.NewGuid().ToString()), request.Password);
            throw new UnauthorizedException(InvalidCredentialsMessage);
        }

        var result = passwordHasher.Verify(user.PasswordHash, request.Password);
        if (result == PasswordCheckResult.Failed || !user.IsActive)
        {
            throw new UnauthorizedException(InvalidCredentialsMessage);
        }

        if (result == PasswordCheckResult.SuccessRehashNeeded)
        {
            user.PasswordHash = passwordHasher.Hash(request.Password);
        }

        user.LastLoginAt = UtcNow();
        await db.SaveChangesAsync(cancellationToken);

        return CreateAuthResponse(user);
    }

    public async Task RequestPasswordResetAsync(ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        var email = NormalizeEmail(request.Email);
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == email && u.IsActive, cancellationToken);
        if (user is null)
        {
            logger.LogInformation("Redefinição de senha solicitada para e-mail sem conta ativa.");
            return;
        }

        var now = UtcNow();
        var options = urlOptions.Value;

        // Um novo pedido revoga os links anteriores ainda válidos.
        var pendingTokens = await db.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.UsedAt == null && t.ExpiresAt > now)
            .ToListAsync(cancellationToken);
        foreach (var pending in pendingTokens)
        {
            pending.UsedAt = now;
        }

        var rawToken = SecureTokens.Generate();
        db.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = SecureTokens.Hash(rawToken),
            CreatedAt = now,
            ExpiresAt = now.AddMinutes(options.PasswordResetTokenLifetimeMinutes),
        });
        await db.SaveChangesAsync(cancellationToken);

        var link = $"{options.FrontendBaseUrl.TrimEnd('/')}/redefinir-senha?token={Uri.EscapeDataString(rawToken)}";
        try
        {
            await emailSender.SendAsync(
                PasswordResetEmail.Create(user.Email, link, options.PasswordResetTokenLifetimeMinutes),
                cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // A resposta continua genérica para não revelar se a conta existe.
            logger.LogError(ex, "Falha ao enviar o e-mail de redefinição de senha para o usuário {UserId}.", user.Id);
        }
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        var tokenHash = SecureTokens.Hash(request.Token);
        var token = await db.PasswordResetTokens
            .Include(t => t.User)
            .SingleOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);

        var now = UtcNow();
        if (token is null || token.UsedAt is not null || token.ExpiresAt <= now || !token.User.IsActive)
        {
            throw new ValidationException(nameof(request.Token), InvalidResetLinkMessage);
        }

        token.User.PasswordHash = passwordHasher.Hash(request.NewPassword);
        token.UsedAt = now;
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Senha redefinida para o usuário {UserId}.", token.UserId);
    }

    private AuthResponse CreateAuthResponse(User user)
    {
        var displayName = user.Role == UserRole.Candidate
            ? user.Candidate?.FullName ?? user.Email
            : user.Company?.TradeName ?? user.Email;

        var token = tokenService.CreateAccessToken(user, displayName);
        return new AuthResponse(token.Token, token.ExpiresAt, new AuthUserResponse(user.Id, user.Email, user.Role, displayName));
    }

    private DateTime UtcNow() => timeProvider.GetUtcNow().UtcDateTime;

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();
}
