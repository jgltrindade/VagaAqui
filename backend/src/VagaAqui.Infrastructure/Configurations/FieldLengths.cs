namespace VagaAqui.Infrastructure.Configurations;

/// <summary>Tamanhos máximos de colunas, compartilhados entre as configurações.</summary>
internal static class FieldLengths
{
    public const int Email = 254;
    public const int PersonName = 150;
    public const int Phone = 20;
    public const int City = 100;
    public const int State = 2;
    public const int ShortText = 150;
    public const int Url = 255;
    public const int FileName = 255;
    public const string LongTextColumnType = "text";
}
