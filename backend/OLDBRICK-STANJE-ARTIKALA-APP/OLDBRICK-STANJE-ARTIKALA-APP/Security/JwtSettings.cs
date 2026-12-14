namespace OLDBRICK_STANJE_ARTIKALA_APP.Security
{
    public class JwtSettings
    {
        public string Key { get; set; } = null!;
        public string Issuer { get; set; } = null!;
        public string Audience { get; set; } = null!;
        public int ExpireMinutes { get; set; }

        // Task 029: ako Jwt:ExpireMinutes fali na serveru (0), token bi istekao odmah po prijavi
        // i Analitika bi odmah vracala 401. Tada vazi godinu dana (odluka iz task-a 024).
        public const int DefaultExpireMinutes = 525600;

        public int EffectiveExpireMinutes => ExpireMinutes > 0 ? ExpireMinutes : DefaultExpireMinutes;
    }
}
