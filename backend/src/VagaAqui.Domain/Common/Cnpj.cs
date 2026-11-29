namespace VagaAqui.Domain.Common;

/// <summary>Validação de CNPJ (14 dígitos com dígitos verificadores).</summary>
public static class Cnpj
{
    private static readonly int[] FirstWeights = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    private static readonly int[] SecondWeights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    /// <summary>Remove pontuação; retorna apenas os dígitos.</summary>
    public static string Normalize(string value) => new(value.Where(char.IsAsciiDigit).ToArray());

    public static bool IsValid(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return false;
        }

        var digits = Normalize(value);
        if (digits.Length != 14 || digits.Distinct().Count() == 1)
        {
            return false;
        }

        var numbers = digits.Select(c => c - '0').ToArray();
        return numbers[12] == CheckDigit(numbers, FirstWeights) && numbers[13] == CheckDigit(numbers, SecondWeights);
    }

    private static int CheckDigit(int[] numbers, int[] weights)
    {
        var sum = weights.Select((weight, index) => weight * numbers[index]).Sum();
        var remainder = sum % 11;
        return remainder < 2 ? 0 : 11 - remainder;
    }
}
