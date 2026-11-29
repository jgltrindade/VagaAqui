using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace VagaAqui.Infrastructure.Data.Converters;

/// <summary>
/// Converte <see cref="DateOnly"/> para <see cref="DateTime"/> na fronteira com o banco.
/// O provider <c>MySql.EntityFrameworkCore</c> cria colunas <c>date</c> para <see cref="DateOnly"/>,
/// mas na leitura entrega <see cref="DateTime"/> e falha no cast (InvalidCastException).
/// Coberto pelos testes de integração de schema.
/// </summary>
internal sealed class DateOnlyConverter() : ValueConverter<DateOnly, DateTime>(
    date => date.ToDateTime(TimeOnly.MinValue),
    dateTime => DateOnly.FromDateTime(dateTime));
