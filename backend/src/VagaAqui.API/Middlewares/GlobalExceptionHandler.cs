using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using VagaAqui.Application.Common.Exceptions;
using VagaAqui.Domain.Exceptions;

namespace VagaAqui.API.Middlewares;

/// <summary>
/// Converte exceções em respostas <see cref="ProblemDetails"/> (RFC 7807) consistentes.
/// Erros inesperados são registrados no log e retornam 500 sem detalhes internos.
/// </summary>
public sealed class GlobalExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title, detail) = exception switch
        {
            ValidationException => (StatusCodes.Status400BadRequest, "Dados inválidos", exception.Message),
            UnauthorizedException => (StatusCodes.Status401Unauthorized, "Não autorizado", exception.Message),
            NotFoundException => (StatusCodes.Status404NotFound, "Recurso não encontrado", exception.Message),
            ForbiddenException => (StatusCodes.Status403Forbidden, "Acesso negado", exception.Message),
            ConflictException => (StatusCodes.Status409Conflict, "Conflito", exception.Message),
            DomainException => (StatusCodes.Status422UnprocessableEntity, "Regra de negócio violada", exception.Message),
            ExternalServiceException => (StatusCodes.Status503ServiceUnavailable, "Serviço externo indisponível", exception.Message),
            _ => (StatusCodes.Status500InternalServerError, "Erro interno", "Ocorreu um erro inesperado. Tente novamente mais tarde."),
        };

        if (status == StatusCodes.Status500InternalServerError)
        {
            logger.LogError(exception, "Erro não tratado em {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);
        }
        else if (exception is ExternalServiceException)
        {
            logger.LogWarning(exception, "Falha em serviço externo: {Message}", exception.Message);
        }

        var problem = exception is ValidationException validation
            ? new ValidationProblemDetails(validation.Errors)
            : new ProblemDetails();
        problem.Status = status;
        problem.Title = title;
        problem.Detail = detail;

        httpContext.Response.StatusCode = status;
        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = problem,
            Exception = exception,
        });
    }
}
