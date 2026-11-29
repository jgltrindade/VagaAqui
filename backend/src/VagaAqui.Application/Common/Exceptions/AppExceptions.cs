namespace VagaAqui.Application.Common.Exceptions;

/// <summary>Credenciais inválidas ou sessão ausente (HTTP 401).</summary>
public class UnauthorizedException(string message) : Exception(message);

/// <summary>Recurso inexistente ou não pertencente ao usuário autenticado (HTTP 404).</summary>
public class NotFoundException(string message) : Exception(message);

/// <summary>Conflito com o estado atual, como duplicidade (HTTP 409).</summary>
public class ConflictException(string message) : Exception(message);

/// <summary>Usuário autenticado sem permissão para a operação (HTTP 403).</summary>
public class ForbiddenException(string message) : Exception(message);

/// <summary>Falha de validação de entrada com erros por campo (HTTP 400).</summary>
public class ValidationException(IDictionary<string, string[]> errors)
    : Exception("Um ou mais campos são inválidos.")
{
    public IDictionary<string, string[]> Errors { get; } = errors;

    public ValidationException(string field, string error)
        : this(new Dictionary<string, string[]> { [field] = [error] })
    {
    }
}

/// <summary>Falha de um serviço externo (ex.: geocodificação indisponível) (HTTP 503).</summary>
public class ExternalServiceException(string message, Exception? inner = null) : Exception(message, inner);
